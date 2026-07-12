import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { CredentialType, SBTInfo } from '../blockchain/interfaces/blockchain.types';

/**
 * SBT 灵魂绑定凭证增强服务
 *
 * 提供 SBT 凭证的完整生命周期管理：
 * - 铸造（issue）— 调用链上合约 + 本地持久化
 * - 吊销（revoke）— 链上标记 + 本地状态更新
 * - 查询（list/detail/verify）— 多维度检索
 * - 统计（stats）— 凭证类型分布、总量等
 *
 * 与 BlockchainService 和 Prisma 深度集成
 */
@Injectable()
export class SbtService {
  private readonly logger = new Logger(SbtService.name);
  private readonly blockchainMode: string;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private blockchain: BlockchainService
  ) {
    this.blockchainMode = this.configService.get<string>('BLOCKCHAIN_MODE', 'mock');
    this.logger.log(`SBT 服务初始化完成 | 区块链模式: ${this.blockchainMode}`);
  }

  // ==================== 核心功能：铸造 SBT ====================

  /**
   * 为用户铸造 SBT 灵魂绑定凭证
   *
   * 完整流程：
   * 1. 参数校验（重复检查、类型合法性）
   * 2. 调用 BlockchainService 执行链上铸造
   * 3. 将凭证信息持久化到 SbtCredential 表
   * 4. 返回完整凭证对象
   *
   * @param userId       用户 ID
   * @param type         凭证类型枚举
   * @param level        凭证等级 (standard/gold/platinum)
   * @param metadataUri  元数据 URI（IPFS 或 HTTP）
   * @param issuedBy     颁发者管理员 ID（可选）
   * @returns 完整的 SBT 凭证信息
   */
  async issueCredential(
    userId: number,
    type: CredentialType,
    level: string = 'standard',
    metadataUri?: string,
    issuedBy?: number
  ): Promise<SBTInfo> {
    this.logger.log(
      `[issueCredential] 开始铸造 SBT | userId=${userId} type=${type} level=${level}`
    );

    // 1. 检查同类型活跃凭证是否已存在（防止重复颁发）
    const existingActive = await this.prisma.sbtCredential.findFirst({
      where: {
        userId,
        credentialType: type,
        status: 'active',
      },
    });

    if (existingActive) {
      throw new BadRequestException(`该用户已持有 ${type} 类型的活跃凭证，不可重复颁发`);
    }

    // 2. 获取用户的 DID 信息和钱包地址
    const didRecord = await this.prisma.didIdentity.findUnique({
      where: { userId },
      include: { wallets: { where: { isPrimary: true, unlinkedAt: null }, take: 1 } },
    });

    const walletAddress =
      didRecord?.primaryWallet ||
      didRecord?.wallets[0]?.walletAddress ||
      '0x0000000000000000000000000000000000000000';

    // 3. 构造元数据 URI（未提供时自动生成）
    const uri =
      metadataUri ||
      `ipfs://bafkrei${Buffer.from(
        JSON.stringify({
          userId,
          type,
          level,
          issuedAt: new Date().toISOString(),
          issuer: 'WOPC-Platform',
        })
      )
        .toString('base64url')
        .substring(0, 44)}`;

    // 4. 调用链上铸造
    let txResult;
    try {
      txResult = await this.blockchain.issueSBTOnChain(walletAddress, type, uri);
      this.logger.log(
        `[issueCredential] 链上铸造成功 | txHash=${txResult.txHash} tokenId=${txResult.tokenId}`
      );
    } catch (chainError: any) {
      this.logger.error(`[issueCredential] 链上铸造失败: ${chainError.message}`);
      // Mock 模式下允许继续使用模拟数据
      if (this.blockchainMode !== 'mock') {
        throw new BadRequestException(`SBT 链上铸造失败: ${chainError.message}`);
      }
      txResult = {
        txHash: `mock_tx_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        blockNumber: Math.floor(Math.random() * 10000000) + 50000000,
        tokenId: Math.floor(Math.random() * 1000000) + 1,
        status: 'confirmed' as any,
      };
    }

    // 5. 持久化到数据库
    const credential = await this.prisma.sbtCredential.create({
      data: {
        userId,
        didId: didRecord?.id,
        walletAddress: walletAddress.toLowerCase(),
        contractAddress: this.blockchain.getConfig().sbtContractAddress || null,
        tokenId: txResult.tokenId ? String(txResult.tokenId) : null,
        credentialType: type,
        credentialLevel: level,
        chainId: String(this.blockchain.getConfig().chainId),
        status: 'active',
        txHash: txResult.txHash,
        metadataUri: uri,
        issuedBy,
      },
    });

    this.logger.log(
      `[issueCredential] SBT 凭证创建成功 | credentialId=${credential.id} type=${type}`
    );

    return this.mapToSBTInfo(credential);
  }

  // ==================== 核心功能：吊销凭证 ====================

  /**
   * 吊销指定的 SBT 凭证
   * @param credentialId 凭证数据库 ID
   * @param reason       吊销原因
   * @param revokedBy    操作人 ID
   * @returns 吊销后的凭证信息
   */
  async revokeCredential(
    credentialId: number,
    reason?: string,
    revokedBy?: number
  ): Promise<SBTInfo> {
    this.logger.log(`[revokeCredential] 吊销凭证 | credentialId=${credentialId}`);

    // 1. 查找凭证
    const credential = await this.prisma.sbtCredential.findUnique({
      where: { id: credentialId },
    });

    if (!credential) {
      throw new NotFoundException(`SBT 凭证不存在: id=${credentialId}`);
    }

    if (credential.status !== 'active') {
      throw new BadRequestException('该凭证已被吊销或已过期');
    }

    // 2. 链上吊销（如果有 tokenId）
    if (credential.tokenId) {
      try {
        await this.blockchain.revokeSBTOnChain(Number(credential.tokenId), reason);
        this.logger.log(`[revokeCredential] 链上吊销成功 | tokenId=${credential.tokenId}`);
      } catch (chainError: any) {
        this.logger.warn(`[revokeCredential] 链上吊销失败（继续本地操作）: ${chainError.message}`);
      }
    }

    // 3. 更新本地状态
    const updated = await this.prisma.sbtCredential.update({
      where: { id: credentialId },
      data: {
        status: 'revoked',
        revokedBy,
        revokedAt: new Date(),
        revokeReason: reason || '管理员吊销',
      },
    });

    return this.mapToSBTInfo(updated);
  }

  // ==================== 查询功能 ====================

  /**
   * 获取用户的所有凭证列表
   * @param userId 用户 ID
   * @param includeRevoked 是否包含已吊销的凭证
   * @returns SBT 凭证列表
   */
  async getUserCredentials(userId: number, includeRevoked: boolean = false): Promise<SBTInfo[]> {
    const where: any = { userId };
    if (!includeRevoked) {
      where.status = 'active';
    }

    const credentials = await this.prisma.sbtCredential.findMany({
      where,
      orderBy: { issuedAt: 'desc' },
    });

    return credentials.map((c) => this.mapToSBTInfo(c));
  }

  /**
   * 验证凭证的有效性（本地 + 可选链上验证）
   * @param credentialId 凭证 ID
   * @param verifyOnChain 是否同时进行链上验证
   * @returns 验证结果
   */
  async verifyCredential(
    credentialId: number,
    verifyOnChain: boolean = false
  ): Promise<{
    isValid: boolean;
    credential: SBTInfo | null;
    onChainValid?: boolean;
  }> {
    const credential = await this.prisma.sbtCredential.findUnique({
      where: { id: credentialId },
    });

    if (!credential) {
      return { isValid: false, credential: null };
    }

    // 基本有效性检查
    const locallyValid = credential.status === 'active';

    if (!verifyOnChain || !credential.tokenId) {
      return { isValid: locallyValid, credential: this.mapToSBTInfo(credential) };
    }

    // 链上验证
    try {
      const chainInfo = await this.blockchain.getCredentialInfoFromChain(
        Number(credential.tokenId)
      );
      const onChainValid = chainInfo.isActive;

      return {
        isValid: locallyValid && onChainValid,
        credential: this.mapToSBTInfo(credential),
        onChainValid,
      };
    } catch (chainError: any) {
      this.logger.warn(`[verifyCredential] 链上验证失败: ${chainError.message}`);
      return { isValid: locallyValid, credential: this.mapToSBTInfo(credential) };
    }
  }

  /**
   * 获取 SBT 凭证统计数据
   * @returns 统计概览
   */
  async getCredentialStats(): Promise<{
    total: number;
    active: number;
    revoked: number;
    byType: Record<string, number>;
    byLevel: Record<string, number>;
    recent7Days: number;
    recent30Days: number;
  }> {
    const now = new Date();
    const daysAgo7 = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const daysAgo30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    const [total, active, revoked, recent7, recent30, byType, byLevel] = await Promise.all([
      this.prisma.sbtCredential.count(),
      this.prisma.sbtCredential.count({ where: { status: 'active' } }),
      this.prisma.sbtCredential.count({ where: { status: 'revoked' } }),
      this.prisma.sbtCredential.count({ where: { issuedAt: { gte: daysAgo7 } } }),
      this.prisma.sbtCredential.count({ where: { issuedAt: { gte: daysAgo30 } } }),
      this.prisma.sbtCredential.groupBy({
        by: ['credentialType'],
        _count: true,
      }),
      this.prisma.sbtCredential.groupBy({
        by: ['credentialLevel'],
        _count: true,
        where: { status: 'active' },
      }),
    ]);

    const typeMap: Record<string, number> = {};
    byType.forEach((item) => {
      typeMap[item.credentialType] = item._count;
    });

    const levelMap: Record<string, number> = {};
    byLevel.forEach((item) => {
      levelMap[item.credentialLevel || 'unknown'] = item._count;
    });

    return {
      total,
      active,
      revoked,
      byType: typeMap,
      byLevel: levelMap,
      recent7Days: recent7,
      recent30Days: recent30,
    };
  }

  /**
   * 获取支持的凭证类型列表
   * @returns 凭证类型定义数组
   */
  async getTypes(): Promise<
    { type: CredentialType; name: string; level: string; description: string }[]
  > {
    return [
      {
        type: CredentialType.KYC_VERIFIED,
        name: 'KYC 验证凭证',
        level: 'standard',
        description: '身份核验通过的证明',
      },
      {
        type: 'MEMBER_GOLD' as any,
        name: '黄金会员',
        level: 'gold',
        description: '黄金等级会员权益凭证',
      },
      {
        type: 'MEMBER_PLATINUM' as any,
        name: '铂金会员',
        level: 'platinum',
        description: '铂金等级会员权益凭证',
      },
      {
        type: CredentialType.VIP,
        name: 'VIP 凭证',
        level: 'gold',
        description: '高级会员权益凭证',
      },
      {
        type: CredentialType.MERCHANT,
        name: '商户凭证',
        level: 'standard',
        description: '认证商家资质凭证',
      },
      {
        type: 'CERTIFIED_AUDITOR' as any,
        name: '认证审计师',
        level: 'platinum',
        description: '专业审计资质认证凭证',
      },
      {
        type: CredentialType.AML_CLEARED,
        name: 'AML 清算凭证',
        level: 'standard',
        description: '反洗钱审查通过凭证',
      },
      {
        type: CredentialType.EXCHANGE_ALLOWED,
        name: '交易所许可凭证',
        level: 'standard',
        description: '数字资产交易许可',
      },
    ];
  }

  /**
   * 按 tokenId 验证凭证有效性
   * @param tokenId 链上 tokenId
   * @returns 验证结果
   */
  async verifyCredentialByToken(tokenId: string): Promise<{
    isValid: boolean;
    credential: SBTInfo | null;
    onChainOwner?: string;
  }> {
    const credential = await this.prisma.sbtCredential.findFirst({
      where: { tokenId },
    });

    if (!credential) {
      return { isValid: false, credential: null };
    }

    // 基本有效性检查
    const locallyValid = credential.status === 'active';

    // 链上查询 owner
    let onChainOwner: string | undefined;
    try {
      const chainInfo = await this.blockchain.getCredentialInfoFromChain(Number(tokenId));
      onChainOwner = chainInfo.owner;
    } catch (err: any) {
      this.logger.warn(`[verifyCredentialByToken] 链上查询失败: ${err.message}`);
    }

    return {
      isValid: locallyValid,
      credential: this.mapToSBTInfo(credential),
      onChainOwner,
    };
  }

  /**
   * 列出用户所有凭证（别名方法）
   * @param userId 用户 ID
   * @returns 凭证列表
   */
  async listCredentials(userId: number): Promise<SBTInfo[]> {
    return this.getUserCredentials(userId, true);
  }

  // ==================== 私有辅助方法 ====================

  /**
   * 将 Prisma SbtCredential 映射为 SBTInfo 接口
   */
  private mapToSBTInfo(record: any): SBTInfo {
    return {
      id: record.id,
      userId: record.userId,
      didId: record.didId,
      walletAddress: record.walletAddress,
      contractAddress: record.contractAddress,
      tokenId: record.tokenId,
      credentialType: record.credentialType as CredentialType,
      credentialLevel: record.credentialLevel,
      chainId: record.chainId,
      status: record.status,
      txHash: record.txHash,
      metadataUri: record.metadataUri,
      issuedBy: record.issuedBy,
      issuedAt: record.issuedAt,
      revokedBy: record.revokedBy,
      revokedAt: record.revokedAt,
      revokeReason: record.revokeReason,
    };
  }
}
