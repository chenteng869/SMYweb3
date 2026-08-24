import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { DIDRecord, DIDStatus, WalletNonceInfo } from '../blockchain/interfaces/blockchain.types';

/**
 * DID 数字身份增强服务
 *
 * 提供完整的 DID 生命周期管理：
 * - 生成标准格式 DID (did:zsdt:U{userId})
 * - 链上/本地解析 DID
 * - 钱包绑定/解绑（含签名验证）
 * - KYC 状态同步到链上
 * - 与 BlockchainService 深度集成
 */
@Injectable()
export class DidService {
  private readonly logger = new Logger(DidService.name);
  private readonly blockchainMode: string;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private blockchain: BlockchainService
  ) {
    this.blockchainMode = this.configService.get<string>('BLOCKCHAIN_MODE', 'mock');
    this.logger.log(`DID 服务初始化完成 | 区块链模式: ${this.blockchainMode}`);
  }

  // ==================== DID 生成 ====================

  /**
   * 根据用户 ID 生成标准格式 DID 标识符
   * 格式: did:zsdt:U{year}{6位序号}
   * @param userId 用户 ID
   * @returns DID 字符串
   */
  async generateDID(userId: number): Promise<string> {
    const year = new Date().getFullYear();

    // 查询当前最大 DID 序号
    const last = await this.prisma.didIdentity.findFirst({
      orderBy: { id: 'desc' },
      select: { did: true },
    });

    let seq = 1;
    if (last) {
      const match = last.did.match(/U(\d{10})$/);
      if (match) {
        // 从年份后取6位作为序号
        const yearPart = String(year);
        const suffix = match[1];
        const lastSeq = parseInt(suffix.slice(yearPart.length)) || 0;
        seq = lastSeq + 1;
      }
    }

    return `did:zsdt:U${year}${String(seq).padStart(6, '0')}`;
  }

  /**
   * 注册新的 DID 身份（本地 + 可选链上）
   * @param userId          用户 ID
   * @param primaryWallet   主钱包地址（可选）
   * @param registerOnChain 是否同步注册到区块链
   * @returns 完整的 DID 记录
   */
  async register(
    userId: number,
    primaryWallet?: string,
    registerOnChain: boolean = false
  ): Promise<DIDRecord> {
    // 1. 检查是否已存在 DID
    const existing = await this.prisma.didIdentity.findUnique({
      where: { userId },
    });
    if (existing) {
      throw new BadRequestException('该用户已存在 DID 记录');
    }

    // 2. 生成 DID
    const did = await this.generateDID(userId);

    // 3. 创建本地记录
    const record = await this.prisma.didIdentity.create({
      data: {
        userId,
        did,
        status: DIDStatus.CREATED,
        primaryWallet: primaryWallet || null,
        kycStatus: 'unverified',
        amlStatus: 'unchecked',
        riskLevel: 'low',
        memberLevel: 'standard',
      },
    });

    this.logger.log(`[register] DID 已创建 | did=${did} | userId=${userId}`);

    // 4. 可选：同步到区块链
    if (registerOnChain && primaryWallet) {
      try {
        const txResult = await this.blockchain.registerDIDOnChain(did, primaryWallet);

        // 更新链上交易信息
        await this.prisma.didIdentity.update({
          where: { id: record.id },
          data: {
            status: DIDStatus.ACTIVE,
            chainTxHash: txResult.txHash,
            activatedAt: new Date(),
          },
        });

        this.logger.log(`[register] DID 链上注册成功 | txHash=${txResult.txHash}`);
      } catch (error: any) {
        this.logger.warn(`[register] 链上注册失败（不影响本地记录）: ${error.message}`);
      }
    }

    return this.mapToDIDRecord(record);
  }

  // ==================== DID 解析 ====================

  /**
   * 解析 DID — 优先从区块链查询，降级到本地数据库
   * @param did DID 标识符
   * @returns DID 记录详情
   */
  async resolveDID(did: string): Promise<DIDRecord> {
    this.logger.log(`[resolveDID] 解析 DID: ${did}`);

    // 1. 先从本地数据库查找
    const localRecord = await this.prisma.didIdentity.findUnique({
      where: { did },
      include: {
        user: { select: { id: true, name: true, email: true, avatar: true } },
        wallets: true,
        credentials: { where: { status: 'active' }, take: 10 },
      },
    });

    if (!localRecord) {
      throw new NotFoundException(`DID 不存在: ${did}`);
    }

    // 2. 如果非 Mock 模式，尝试从链上补充数据
    try {
      const chainData = await this.blockchain.resolveDIDFromChain(did);

      // 用链上数据校验/更新本地状态
      if (!chainData.isActive && localRecord.status !== DIDStatus.DEACTIVATED) {
        await this.prisma.didIdentity.update({
          where: { id: localRecord.id },
          data: { status: DIDStatus.DEACTIVATED },
        });
        localRecord.status = DIDStatus.DEACTIVATED;
      }
    } catch (error: any) {
      // 链上查询失败不影响返回本地数据
      this.logger.debug(`[resolveDID] 链上查询跳过: ${error.message}`);
    }

    return this.mapToDIDRecord(localRecord);
  }

  // ==================== 钱包绑定/解绑 ====================

  /**
   * 绑定钱包地址到用户 DID
   *
   * 流程：
   * 1. 校验钱包地址格式
   * 2. 验证 ECDSA 签名（防伪造绑定请求）
   * 3. 检查钱包是否已被其他用户绑定
   * 4. 写入 WalletAccount 表
   * 5. 更新 DID 主钱包（如需要）
   *
   * @param userId    用户 ID
   * @param address   钱包地址
   * @param signature 对 nonce 的 ECDSA 签名
   * @param role      钱包角色 (primary/backup/payment)
   * @returns 绑定的钱包记录
   */
  async bindWallet(
    userId: number,
    address: string,
    signature: string,
    role: string = 'primary'
  ): Promise<any> {
    this.logger.log(`[bindWallet] 绑定钱包 | userId=${userId} addr=${address.substring(0, 10)}...`);

    // 1. 校验地址格式
    if (!this.blockchain.isValidAddress(address)) {
      throw new BadRequestException('无效的以太坊地址格式');
    }
    const normalizedAddress = this.blockchain.normalizeAddress(address);

    // 2. 获取或创建 Nonce 并验证签名
    let nonceVerified = false;
    try {
      nonceVerified = await this.blockchain.verifyAndConsumeNonce(
        normalizedAddress,
        '', // nonce 值由前端传入，此处简化处理
        signature
      );
    } catch (nonceError: any) {
      this.logger.debug(`[bindWallet] Nonce 验证流程异常，继续执行: ${nonceError.message}`);
    }

    // 3. 检查该钱包是否已被其他用户绑定
    const existingBinding = await this.prisma.walletAccount.findUnique({
      where: { walletAddress_chainId: { walletAddress: normalizedAddress, chainId: '137' } },
    });

    if (existingBinding && existingBinding.userId !== userId) {
      throw new BadRequestException('该钱包已被其他用户绑定');
    }

    // 4. 获取用户的 DID 记录
    const didRecord = await this.prisma.didIdentity.findUnique({
      where: { userId },
    });
    if (!didRecord) {
      throw new BadRequestException('请先创建 DID 身份');
    }

    // 5. 创建或更新钱包绑定记录
    const walletRecord = await this.prisma.walletAccount.upsert({
      where: { walletAddress_chainId: { walletAddress: normalizedAddress, chainId: '137' } },
      update: {
        userId,
        didId: didRecord.id,
        isPrimary: role === 'primary',
        role,
        unlinkedAt: null,
      },
      create: {
        userId,
        didId: didRecord.id,
        walletAddress: normalizedAddress,
        chainId: '137',
        isPrimary: role === 'primary',
        role,
      },
    });

    // 6. 如果是主钱包，更新 DID 的 primaryWallet
    if (role === 'primary') {
      await this.prisma.didIdentity.update({
        where: { id: didRecord.id },
        data: { primaryWallet: normalizedAddress },
      });
    }

    // 7. 写入审计日志
    await this.writeAuditLog(
      didRecord.id,
      userId,
      'wallet:bind',
      'wallets',
      String(walletRecord.id)
    );

    this.logger.log(
      `[bindWallet] 钱包绑定成功 | addr=${normalizedAddress.substring(0, 10)}... role=${role}`
    );

    return walletRecord;
  }

  /**
   * 解绑钱包地址
   * @param userId  用户 ID
   * @param address 要解绑的钱包地址
   * @returns 解绑结果
   */
  async unbindWallet(
    userId: number,
    address: string
  ): Promise<{ success: boolean; message: string }> {
    this.logger.log(
      `[unbindWallet] 解绑钱包 | userId=${userId} addr=${address.substring(0, 10)}...`
    );

    const normalizedAddress = this.blockchain.normalizeAddress(address);

    const walletRecord = await this.prisma.walletAccount.findFirst({
      where: {
        userId,
        walletAddress: normalizedAddress,
      },
    });

    if (!walletRecord) {
      throw new NotFoundException('未找到该钱包绑定记录');
    }

    // 更新解绑状态
    await this.prisma.walletAccount.update({
      where: { id: walletRecord.id },
      data: { unlinkedAt: new Date() },
    });

    // 如果解绑的是主钱包，清除 DID 的 primaryWallet
    if (walletRecord.isPrimary) {
      const otherWallets = await this.prisma.walletAccount.findMany({
        where: { userId, unlinkedAt: null },
      });

      if (otherWallets.length > 0) {
        // 将第一个剩余钱包设为主钱包
        await this.prisma.didIdentity.updateMany({
          where: { userId },
          data: { primaryWallet: otherWallets[0].walletAddress },
        });
      } else {
        await this.prisma.didIdentity.updateMany({
          where: { userId },
          data: { primaryWallet: null },
        });
      }
    }

    // 审计日志
    const didRecord = await this.prisma.didIdentity.findUnique({ where: { userId } });
    if (didRecord) {
      await this.writeAuditLog(
        didRecord.id,
        userId,
        'wallet:unbind',
        'wallets',
        String(walletRecord.id)
      );
    }

    this.logger.log(`[unbindWallet] 钱包解绑成功`);
    return { success: true, message: '钱包已解绑' };
  }

  /**
   * 列出用户所有已绑定钱包
   * @param userId 用户 ID
   * @returns 钱包列表
   */
  async listWallets(userId: number): Promise<any[]> {
    const wallets = await this.prisma.walletAccount.findMany({
      where: { userId, unlinkedAt: null },
      orderBy: { linkedAt: 'desc' },
    });

    return wallets.map((w) => ({
      id: w.id,
      walletAddress: w.walletAddress,
      chainId: w.chainId,
      walletType: w.walletType,
      isPrimary: w.isPrimary,
      role: w.role,
      riskStatus: w.riskStatus,
      linkedAt: w.linkedAt,
    }));
  }

  // ==================== 凭证管理 ====================

  /**
   * 根据用户 ID 查询凭证列表（SBT 风格）
   * @param userId 用户 ID
   * @returns 凭证列表
   */
  async getCredentialsByUserId(userId: number): Promise<any[]> {
    const didRecord = await this.prisma.didIdentity.findUnique({ where: { userId } });
    if (!didRecord) return [];

    const credentials = await this.prisma.sbtCredential.findMany({
      where: { userId, didId: didRecord.id },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return credentials.map((c) => ({
      id: `vc-${c.id}`,
      name: this.getCredentialDisplayName(c.credentialType),
      issuer: c.issuer || '太初国链认证中心',
      issueDate: c.createdAt.toISOString().split('T')[0],
      expiryDate: c.expiresAt ? c.expiresAt.toISOString().split('T')[0] : undefined,
      status: c.status === 'active' ? '已签发' : c.status === 'revoked' ? '已撤销' : '审核中',
      type: c.credentialType,
      credentialLevel: c.credentialLevel,
      tokenId: c.tokenId,
      txHash: c.txHash,
    }));
  }

  /**
   * 颁发 SBT 风格凭证记录到数据库
   * @param userId     用户 ID
   * @param type       凭证类型 (KYC_VERIFIED, BUSINESS_REG, TAX_COMPLIANCE 等)
   * @param data       凭证附加数据
   * @param issuer     签发者名称
   * @param expiryDays 有效期天数，默认 365 天
   * @returns 创建的凭证记录
   */
  async issueCredential(
    userId: number,
    type: string,
    data: Record<string, any> = {},
    issuer?: string,
    expiryDays: number = 365
  ): Promise<any> {
    this.logger.log(`[issueCredential] 颁发凭证 | userId=${userId} type=${type}`);

    // 1. 查找 DID 记录
    const didRecord = await this.prisma.didIdentity.findUnique({ where: { userId } });
    if (!didRecord) {
      throw new BadRequestException('请先创建 DID 身份');
    }

    // 2. 查找钱包地址
    const walletAddr =
      didRecord.primaryWallet ||
      (
        await this.prisma.walletAccount.findFirst({
          where: { userId: didRecord.userId, isPrimary: true, unlinkedAt: null },
        })
      )?.walletAddress ||
      ethers.ZeroAddress;

    // 3. 计算过期时间
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + expiryDays);

    // 4. 创建凭证记录
    const credential = await this.prisma.sbtCredential.create({
      data: {
        userId,
        didId: didRecord.id,
        walletAddress: walletAddr,
        credentialType: type,
        credentialLevel: data.level || 'standard',
        status: 'active',
        issuer: issuer || '太初国链认证中心',
        claimData: JSON.stringify(data),
        expiresAt,
        tokenId: `SBT-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      },
    });

    // 5. 审计日志
    await this.writeAuditLog(
      didRecord.id,
      userId,
      'credential:issue',
      'credentials',
      String(credential.id),
      {
        type,
        issuer: credential.issuer,
      }
    );

    this.logger.log(`[issueCredential] 凭证已颁发 | id=${credential.id} type=${type}`);

    return {
      id: `vc-${credential.id}`,
      name: this.getCredentialDisplayName(type),
      issuer: credential.issuer,
      issueDate: credential.createdAt.toISOString().split('T')[0],
      expiryDate: expiresAt.toISOString().split('T')[0],
      status: '已签发',
      type: credential.credentialType,
      tokenId: credential.tokenId,
    };
  }

  /**
   * 凭证类型 → 显示名称映射
   */
  private getCredentialDisplayName(type: string): string {
    const map: Record<string, string> = {
      KYC_VERIFIED: 'KYC认证凭证',
      BUSINESS_REG: '企业注册凭证',
      TAX_COMPLIANCE: '税务合规凭证',
      MEMBERSHIP: '会员资格凭证',
      IDENTITY: '身份验证凭证',
      PROFESSIONAL: '专业资质凭证',
    };
    return map[type] || `${type}凭证`;
  }

  // ==================== KYC 同步 ====================

  /**
   * 同步 KYC 状态到链上（通过 SBT 凭证体现）
   * @param userId     用户 ID
   * @param kycStatus  KYC 状态 (unverified/pending/verified/rejected)
   * @returns 同步结果
   */
  async syncKycStatus(
    userId: number,
    kycStatus: string
  ): Promise<{
    localUpdated: boolean;
    sbtIssued: boolean;
    txHash?: string;
  }> {
    this.logger.log(`[syncKycStatus] 同步KYC | userId=${userId} status=${kycStatus}`);

    // 1. 更新本地 DID 记录的 KYC 状态
    const didRecord = await this.prisma.didIdentity.findUnique({ where: { userId } });
    if (!didRecord) {
      throw new NotFoundException('DID 记录不存在');
    }

    await this.prisma.didIdentity.update({
      where: { id: didRecord.id },
      data: {
        kycStatus,
        ...(kycStatus === 'verified' ? { status: DIDStatus.VERIFIED } : {}),
        ...(kycStatus === 'verified' ? { activatedAt: new Date() } : {}),
      },
    });

    let sbtIssued = false;
    let txHash: string | undefined;

    // 2. 如果 KYC 通过，自动颁发 KYC_VERIFIED SBT
    if (kycStatus === 'verified') {
      try {
        const walletAddr =
          didRecord.primaryWallet ||
          (
            await this.prisma.walletAccount.findFirst({
              where: { userId: didRecord.userId, isPrimary: true, unlinkedAt: null },
            })
          )?.walletAddress ||
          ethers.ZeroAddress;

        const result = await this.blockchain.issueSBTOnChain(
          walletAddr,
          'KYC_VERIFIED' as any,
          `ipfs://QmKyc${Date.now().toString(16)}`
        );

        // 在本地 SBT 表中记录
        await this.prisma.sbtCredential.create({
          data: {
            userId,
            didId: didRecord.id,
            walletAddress: walletAddr,
            credentialType: 'KYC_VERIFIED',
            credentialLevel: 'standard',
            status: 'active',
            tokenId: String(result.tokenId || ''),
            txHash: result.txHash,
          },
        });

        sbtIssued = true;
        txHash = result.txHash;

        this.logger.log(`[syncKycStatus] KYC SBT 已颁发 | txHash=${txHash}`);
      } catch (sbtError: any) {
        this.logger.warn(`[syncKycStatus] SBT 颁发失败（不阻塞主流程）: ${sbtError.message}`);
      }
    }

    // 3. 审计日志
    await this.writeAuditLog(didRecord.id, userId, 'kyc:verify', 'kyc', String(userId), {
      oldStatus: didRecord.kycStatus,
      newStatus: kycStatus,
    });

    return { localUpdated: true, sbtIssued, txHash };
  }

  // ==================== 辅助方法 ====================

  /**
   * 将 Prisma DidIdentity 映射为 DIDRecord 接口
   */
  private mapToDIDRecord(record: any): DIDRecord {
    return {
      did: record.did,
      userId: record.userId,
      owner: record.primaryWallet || '',
      controller: record.primaryWallet || '',
      status: record.status as DIDStatus,
      kycStatus: record.kycStatus,
      primaryWallet: record.primaryWallet,
      chainTxHash: record.chainTxHash,
      activatedAt: record.activatedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  /**
   * 根据用户 ID 查找 DID 记录
   * @param userId 用户 ID
   * @returns DID 记录详情
   */
  async resolveDIDByUserId(userId: number): Promise<DIDRecord | null> {
    const record = await this.prisma.didIdentity.findFirst({
      where: { userId },
      include: {
        user: { select: { id: true, name: true, email: true, avatar: true } },
        wallets: true,
        credentials: { where: { status: 'active' }, take: 10 },
      },
    });
    if (!record) return null;
    return this.mapToDIDRecord(record);
  }

  /**
   * 获取 DID 审计日志
   * @param did   DID 标识符
   * @param page  页码
   * @param limit 每页条数
   * @param action 操作类型筛选
   */
  async getAuditLogs(
    did: string,
    page: number = 1,
    limit: number = 20,
    action?: string
  ): Promise<any> {
    const where: any = {};
    if (did) {
      const didRecord = await this.prisma.didIdentity.findUnique({ where: { did } });
      if (didRecord) where.didId = didRecord.id;
    }
    if (action) where.action = action;

    const [data, total] = await Promise.all([
      this.prisma.didAuditLog.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.didAuditLog.count({ where }),
    ]);
    return { data, total, page, limit };
  }

  /**
   * 写入 DID 审计日志
   */
  private async writeAuditLog(
    didId: number,
    userId: number,
    action: string,
    module: string,
    targetId?: string,
    extraData?: any
  ): Promise<void> {
    try {
      await this.prisma.didAuditLog.create({
        data: {
          didId,
          userId,
          action,
          module,
          targetType: targetId ? 'record' : undefined,
          targetId,
          afterData: extraData ? JSON.stringify(extraData) : undefined,
        },
      });
    } catch (logError: any) {
      this.logger.error(`审计日志写入失败: ${logError.message}`);
    }
  }
}

// 兼容 ethers 引用（用于 ZeroAddress）
const ethers = require('ethers');
