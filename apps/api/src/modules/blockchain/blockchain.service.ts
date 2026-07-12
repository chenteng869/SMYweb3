import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';
import { ethers, Contract, Wallet, formatUnits, JsonRpcProvider, TransactionReceipt } from 'ethers';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import {
  BlockchainConfig,
  CredentialType,
  DIDRecord,
  DIDStatus,
  SBTInfo,
  TxResult,
  TxStatus,
  ChainId,
  WalletNonceInfo,
} from './interfaces/blockchain.types';

// ==================== 合约 ABI 定义 ====================

/** SBT 凭证合约 ABI */
const SBT_ABI = [
  'function issue(address to, uint8 credType, string uri) external returns (uint256 tokenId)',
  'function revoke(uint256 tokenId, string reason) external',
  'function getCredentialInfo(uint256 tokenId) external view returns (uint256 tokenId_, address owner, uint8 credType, string uri, uint256 issuedAt, uint256 revokedAt, bool isActive)',
  'function getCredentialsByOwner(address owner) external view returns (uint256[] memory)',
  'function getActiveCredentialCount(address owner) external view returns (uint256)',
  'function tokenURI(uint256 tokenId) external view returns (string)',
];

/** DID 注册表合约 ABI */
const DID_REGISTRY_ABI = [
  'function registerDID(string did, address owner) external',
  'function resolveDID(string did) external view returns (address owner, address controller, bool isActive)',
  'function updateController(string did, address newController) external',
  'function deactivateDID(string did) external',
  'function reactivateDID(string did) external',
  'function isDIDValid(string did) external view returns (bool)',
  'function getDIDRecord(string did) external view returns (string did_, address owner, address controller, bool isActive, uint256 createdAt, uint256 deactivatedAt)',
];

/** 文件存证合约 ABI */
const EVIDENCE_ABI = [
  'function storeHash(string fileHash, string metadata) external returns (uint256 evidenceId)',
  'function verifyHash(string fileHash) external view returns (bool exists, uint256 evidenceId, uint256 timestamp)',
  'function getEvidence(uint256 evidenceId) external view returns (uint256 id, string fileHash, address submitter, uint256 timestamp, string metadata, bool isActive)',
  'function revokeEvidence(uint256 evidenceId, string reason) external',
  'function getTotalEvidences() external view returns (uint256)',
];

/**
 * 区块链核心服务
 *
 * 提供统一的区块链交互层，封装了：
 * - RPC 连接管理（Alchemy / Infura）
 * - 智能合约实例管理（SBT / DID Registry / File Evidence）
 * - DID 注册/解析/停用
 * - SBT 凭证铸造/吊销/查询
 * - 文件存证（SHA-256 计算 → 上链）
 * - ECDSA 签名验证
 * - 交易查询和确认
 * - Wallet Nonce 管理
 *
 * 支持 Mock 模式：当未配置真实 RPC 时自动降级为模拟数据返回
 */
@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);

  /** 区块链配置 */
  private config: BlockchainConfig;

  /** ethers.js v6 Provider 实例 */
  private provider: JsonRpcProvider | null = null;

  /** 签名钱包实例 */
  private wallet: Wallet | null = null;

  /** SBT 凭证合约实例 */
  private sbtContract: Contract | null = null;

  /** DID 注册表合约实例 */
  private didContract: Contract | null = null;

  /** 文件存证合约实例 */
  private evidenceContract: Contract | null = null;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    // 从环境变量加载配置
    this.config = this.loadConfig();
    this.initializeProvider();
  }

  // ==================== 初始化与配置 ====================

  /**
   * 从环境变量和 ConfigService 加载区块链配置
   * @returns 完整的 BlockchainConfig 对象
   */
  private loadConfig(): BlockchainConfig {
    const rpcUrl = this.configService.get<string>('BLOCKCHAIN_RPC_URL', '');
    const privateKey = this.configService.get<string>('BLOCKCHAIN_PRIVATE_KEY', '');
    const mockMode = this.configService.get<string>('BLOCKCHAIN_MODE', 'mock') === 'mock';
    const chainId = Number(this.configService.get<number>('BLOCKCHAIN_CHAIN_ID', 137));

    const config: BlockchainConfig = {
      isMockMode: mockMode || !rpcUrl || !privateKey,
      rpcUrl,
      chainId: chainId as ChainId,
      privateKey,
      sbtContractAddress: this.configService.get<string>('BLOCKCHAIN_SBT_CONTRACT', ''),
      didContractAddress: this.configService.get<string>('BLOCKCHAIN_DID_CONTRACT', ''),
      evidenceContractAddress: this.configService.get<string>('BLOCKCHAIN_EVIDENCE_CONTRACT', ''),
      gasPriceMultiplier: this.configService.get<number>('BLOCKCHAIN_GAS_MULTIPLIER', 1.2),
      confirmationBlocks: this.configService.get<number>('BLOCKCHAIN_CONFIRMATION_BLOCKS', 2),
      apiKey: this.configService.get<string>('BLOCKCHAIN_API_KEY', ''),
    };

    if (config.isMockMode) {
      this.logger.warn('⚠️  区块链 Mock 模式已启用 — 所有链上操作将返回模拟数据');
      this.logger.warn('   设置 BLOCKCHAIN_MODE=live 并配置 RPC/私钥以启用生产模式');
    } else {
      this.logger.log(
        `✅ 区块链服务初始化完成 | ChainId: ${config.chainId} | RPC: ${config.rpcUrl.substring(0, 30)}...`
      );
    }

    return config;
  }

  /**
   * 初始化 Provider、Wallet 和合约实例
   * 仅在非 Mock 模式下创建真实连接
   */
  private initializeProvider(): void {
    if (this.config.isMockMode) return;

    try {
      this.provider = new ethers.JsonRpcProvider(this.config.rpcUrl);
      this.wallet = new Wallet(this.config.privateKey, this.provider);

      // 初始化合约实例
      if (this.config.sbtContractAddress) {
        this.sbtContract = new Contract(this.config.sbtContractAddress, SBT_ABI, this.wallet);
        this.logger.log(`SBT 合约已连接: ${this.config.sbtContractAddress}`);
      }
      if (this.config.didContractAddress) {
        this.didContract = new Contract(
          this.config.didContractAddress,
          DID_REGISTRY_ABI,
          this.wallet
        );
        this.logger.log(`DID 合约已连接: ${this.config.didContractAddress}`);
      }
      if (this.config.evidenceContractAddress) {
        this.evidenceContract = new Contract(
          this.config.evidenceContractAddress,
          EVIDENCE_ABI,
          this.wallet
        );
        this.logger.log(`存证合约已连接: ${this.config.evidenceContractAddress}`);
      }
    } catch (error: any) {
      this.logger.error(`初始化区块链连接失败: ${error.message}`);
      // 降级到 Mock 模式
      this.config.isMockMode = true;
      this.logger.warn('已自动降级至 Mock 模式');
    }
  }

  // ==================== DID 相关操作 ====================

  /**
   * 在链上注册 DID 身份
   * @param did       DID 标识符
   * @param owner     所有者地址
   * @param controller 控制器地址（可选，默认同 owner）
   * @returns 交易结果
   */
  async registerDIDOnChain(did: string, owner: string, controller?: string): Promise<TxResult> {
    this.logger.log(`[registerDIDOnChain] 注册 DID: ${did}, owner: ${owner}`);

    // Mock 模式：返回模拟数据
    if (this.config.isMockMode || !this.didContract) {
      return this.mockTxResult('registerDID');
    }

    try {
      const tx = await this.didContract.registerDID(did, owner);
      const receipt = await tx.wait(this.config.confirmationBlocks);

      this.logger.log(`[registerDIDOnChain] DID 链上注册成功 | txHash: ${receipt.hash}`);

      return {
        txHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        gasUsed: receipt.gasUsed,
        status: TxStatus.CONFIRMED,
      };
    } catch (error: any) {
      this.logger.error(`[registerDIDOnChain] 链上注册失败: ${error.message}`);
      throw new BadRequestException(`DID 链上注册失败: ${error.message}`);
    }
  }

  /**
   * 解析 DID 到链上地址信息
   * @param did DID 标识符
   * @returns DID 记录信息
   */
  async resolveDIDFromChain(did: string): Promise<{
    owner: string;
    controller: string;
    isActive: boolean;
  }> {
    if (this.config.isMockMode || !this.didContract) {
      // Mock 模式：从本地数据库查找
      const localRecord = await this.prisma.didIdentity.findUnique({
        where: { did },
      });
      if (!localRecord) throw new NotFoundException(`DID 不存在: ${did}`);

      return {
        owner: localRecord.primaryWallet || ethers.ZeroAddress,
        controller: localRecord.primaryWallet || ethers.ZeroAddress,
        isActive: ![DIDStatus.REVOKED, DIDStatus.DEACTIVATED].includes(
          localRecord.status as DIDStatus
        ),
      };
    }

    try {
      const result = await this.didContract.resolveDID(did);
      return {
        owner: result[0],
        controller: result[1],
        isActive: result[2],
      };
    } catch (error: any) {
      this.logger.error(`[resolveDIDFromChain] 解析失败: ${error.message}`);
      throw new BadRequestException(`DID 解析失败: ${error.message}`);
    }
  }

  /**
   * 停用链上 DID
   * @param did DID 标识符
   * @returns 交易结果
   */
  async deactivateDIDOnChain(did: string): Promise<TxResult> {
    if (this.config.isMockMode || !this.didContract) {
      return this.mockTxResult('deactivateDID');
    }

    try {
      const tx = await this.didContract.deactivateDID(did);
      const receipt = await tx.wait(this.config.confirmationBlocks);
      return {
        txHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        status: TxStatus.CONFIRMED,
      };
    } catch (error: any) {
      throw new BadRequestException(`DID 停用失败: ${error.message}`);
    }
  }

  // ==================== SBT 凭证操作 ====================

  /**
   * 在链上铸造 SBT 灵魂绑定凭证
   * @param to         接收者地址
   * @param credType   凭证类型枚举值
   * @param uri        元数据 URI
   * @returns 包含 tokenId 的交易结果
   */
  async issueSBTOnChain(
    to: string,
    credType: CredentialType,
    uri: string
  ): Promise<TxResult & { tokenId?: number }> {
    this.logger.log(`[issueSBTOnChain] 铸造 SBT | to: ${to}, type: ${credType}`);

    if (this.config.isMockMode || !this.sbtContract) {
      const mockResult = this.mockTxResult('issueSBT') as TxResult & { tokenId?: number };
      mockResult.tokenId = Math.floor(Math.random() * 1000000) + 1;
      return mockResult;
    }

    try {
      // 将 CredentialType 枚举转为 Solidity uint8
      const typeMap: Record<CredentialType, number> = {
        [CredentialType.KYC_VERIFIED]: 0,
        [CredentialType.MEMBER]: 1,
        [CredentialType.VIP]: 2,
        [CredentialType.MERCHANT]: 3,
        [CredentialType.AML_CLEARED]: 4,
        [CredentialType.EXCHANGE_ALLOWED]: 5,
      };

      const tx = await this.sbtContract.issue(to, typeMap[credType], uri);
      const receipt = await tx.wait(this.config.confirmationBlocks);

      // 从事件日志中提取 tokenId
      let tokenId: number | undefined;
      for (const log of receipt.logs) {
        try {
          const parsed = this.sbtContract!.interface.parseLog(log);
          if (parsed?.name === 'CredentialIssued') {
            tokenId = Number(parsed.args.tokenId);
            break;
          }
        } catch {
          continue;
        }
      }

      this.logger.log(
        `[issueSBTOnChain] SBT 铸造成功 | txHash: ${receipt.hash} | tokenId: ${tokenId ?? 'unknown'}`
      );

      return {
        txHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        gasUsed: receipt.gasUsed,
        status: TxStatus.CONFIRMED,
        tokenId,
      };
    } catch (error: any) {
      this.logger.error(`[issueSBTOnChain] SBT 铸造失败: ${error.message}`);
      throw new BadRequestException(`SBT 铸造失败: ${error.message}`);
    }
  }

  /**
   * 吊销链上 SBT 凭证
   * @param tokenId Token ID
   * @param reason  吊销原因
   * @returns 交易结果
   */
  async revokeSBTOnChain(tokenId: number, reason?: string): Promise<TxResult> {
    if (this.config.isMockMode || !this.sbtContract) {
      return this.mockTxResult('revokeSBT');
    }

    try {
      const tx = await this.sbtContract.revoke(tokenId, reason || '');
      const receipt = await tx.wait(this.config.confirmationBlocks);
      return {
        txHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        status: TxStatus.CONFIRMED,
      };
    } catch (error: any) {
      throw new BadRequestException(`SBT 吊销失败: ${error.message}`);
    }
  }

  /**
   * 查询链上凭证详情
   * @param tokenId Token ID
   * @returns 凭证详情
   */
  async getCredentialInfoFromChain(tokenId: number): Promise<any> {
    if (this.config.isMockMode || !this.sbtContract) {
      return {
        tokenId,
        owner: ethers.ZeroAddress,
        credType: 0,
        uri: `ipfs://QmMock${randomBytes(8).toString('hex')}`,
        issuedAt: Math.floor(Date.now() / 1000),
        revokedAt: 0,
        isActive: true,
      };
    }

    try {
      return await this.sbtContract.getCredentialInfo(tokenId);
    } catch (error: any) {
      throw new NotFoundException(`凭证不存在或查询失败: ${error.message}`);
    }
  }

  // ==================== 文件存证操作 ====================

  /**
   * 存储文件哈希到区块链
   * @param fileHash  SHA-256 哈希（64 位十六进制字符串）
   * @param metadata  元数据（JSON 字符串）
   * @returns 交易结果 + evidenceId
   */
  async storeHashOnChain(
    fileHash: string,
    metadata: string
  ): Promise<TxResult & { evidenceId?: number }> {
    this.logger.log(`[storeHashOnChain] 上链存证 | hash: ${fileHash.substring(0, 16)}...`);

    if (this.config.isMockMode || !this.evidenceContract) {
      const mockResult = this.mockTxResult('storeHash') as TxResult & { evidenceId?: number };
      mockResult.evidenceId = Math.floor(Math.random() * 1000000) + 1;
      return mockResult;
    }

    try {
      const tx = await this.evidenceContract.storeHash(fileHash, metadata);
      const receipt = await tx.wait(this.config.confirmationBlocks);

      let evidenceId: number | undefined;
      for (const log of receipt.logs) {
        try {
          const parsed = this.evidenceContract!.interface.parseLog(log);
          if (parsed?.name === 'EvidenceStored') {
            evidenceId = Number(parsed.args.evidenceId);
            break;
          }
        } catch {
          continue;
        }
      }

      this.logger.log(
        `[storeHashOnChain] 存证上链成功 | txHash: ${receipt.hash} | evidenceId: ${evidenceId}`
      );

      return {
        txHash: receipt.hash,
        blockNumber: Number(receipt.blockNumber),
        gasUsed: receipt.gasUsed,
        status: TxStatus.CONFIRMED,
        evidenceId,
      };
    } catch (error: any) {
      this.logger.error(`[storeHashOnChain] 存证上链失败: ${error.message}`);
      throw new BadRequestException(`存证上链失败: ${error.message}`);
    }
  }

  /**
   * 验证文件哈希是否已在链上存在
   * @param fileHash SHA-256 哈希
   * @returns 是否存在及关联信息
   */
  async verifyHashOnChain(fileHash: string): Promise<{
    exists: boolean;
    evidenceId: number;
    timestamp: number;
  }> {
    if (this.config.isMockMode || !this.evidenceContract) {
      // Mock：在数据库中查找
      const record = await this.prisma.blockchainEvidence.findFirst({
        where: { fileHash },
      });
      return {
        exists: !!record,
        evidenceId: record?.id || 0,
        timestamp: record ? Math.floor(record.createdAt.getTime() / 1000) : 0,
      };
    }

    try {
      const result = await this.evidenceContract.verifyHash(fileHash);
      return {
        exists: result[0],
        evidenceId: Number(result[1]),
        timestamp: Number(result[2]),
      };
    } catch (error: any) {
      throw new BadRequestException(`哈希验证失败: ${error.message}`);
    }
  }

  /**
   * 计算文件的 SHA-256 哈希值
   * @param fileBuffer 文件二进制内容
   * @returns 十六进制哈希字符串（小写，64 字符）
   */
  calculateFileHash(fileBuffer: Buffer): string {
    return createHash('sha256').update(new Uint8Array(fileBuffer)).digest('hex');
  }

  // ==================== ECDSA 签名验证 ====================

  /**
   * 使用 ECDSA (secp256k1) 验证签名是否来自指定地址
   * @param message   原始消息（将被 hash 处理）
   * @param signature 签名（65 字节，r+s+v 格式）
   * @param address   声称的签名者地址
   * @returns 验签是否通过
   */
  async verifyECDSASignature(
    message: string,
    signature: string,
    address: string
  ): Promise<boolean> {
    try {
      // 使用 ethers.js 的 recoverAddress 进行验签
      const messageHash = ethers.hashMessage(message);
      const recoveredAddress = ethers.recoverAddress(messageHash, signature);
      return recoveredAddress.toLowerCase() === address.toLowerCase();
    } catch (error: any) {
      this.logger.warn(`[verifyECDSA] 验签异常: ${error.message}`);
      return false;
    }
  }

  /**
   * 对消息进行 ECDSA 签名（使用服务端私钥）
   * @param message 待签名消息
   * @returns 签名值（65 字节 hex）
   */
  async signMessage(message: string): Promise<string> {
    if (this.config.isMockMode || !this.wallet) {
      // Mock 模式：返回伪签名
      return `0x${randomBytes(65).toString('hex')}`;
    }
    return this.wallet.signMessage(message);
  }

  // ==================== 交易查询与确认 ====================

  /**
   * 根据交易哈希查询链上交易状态
   * @param txHash 交易哈希
   * @returns 交易回执信息
   */
  async queryTransaction(txHash: string): Promise<{
    txHash: string;
    blockNumber: number | null;
    from: string;
    to: string | null;
    status: TxStatus;
    gasUsed: bigint | null;
    confirmations: number;
  }> {
    if (this.config.isMockMode || !this.provider) {
      return {
        txHash,
        blockNumber: Math.floor(Math.random() * 50000000) + 50000000,
        from: ethers.ZeroAddress,
        to: ethers.ZeroAddress,
        status: TxStatus.CONFIRMED,
        gasUsed: BigInt(21000),
        confirmations: Math.floor(Math.random() * 1000) + 10,
      };
    }

    try {
      const [receipt, tx] = await Promise.all([
        this.provider.getTransactionReceipt(txHash),
        this.provider.getTransaction(txHash),
      ]);

      if (!receipt && !tx) {
        return {
          txHash,
          blockNumber: null,
          from: '',
          to: null,
          status: TxStatus.PENDING,
          gasUsed: null,
          confirmations: 0,
        };
      }

      const currentBlock = await this.provider.getBlockNumber();
      const confirmations = receipt?.blockNumber ? currentBlock - Number(receipt.blockNumber) : 0;

      return {
        txHash,
        blockNumber: receipt?.blockNumber ? Number(receipt.blockNumber) : null,
        from: tx?.from || '',
        to: tx?.to || null,
        status:
          receipt?.status === 1
            ? TxStatus.CONFIRMED
            : receipt?.status === 0
              ? TxStatus.FAILED
              : TxStatus.PENDING,
        gasUsed: receipt?.gasUsed || null,
        confirmations,
      };
    } catch (error: any) {
      this.logger.error(`[queryTransaction] 查询失败: ${error.message}`);
      throw new BadRequestException(`交易查询失败: ${error.message}`);
    }
  }

  /**
   * 获取当前区块号
   * @returns 最新区块号
   */
  async getCurrentBlockNumber(): Promise<number> {
    if (this.config.isMockMode || !this.provider) {
      return Math.floor(Date.now() / 12000); // 约 12 秒一个块的模拟
    }
    return this.provider.getBlockNumber();
  }

  // ==================== Wallet Nonce 管理 ====================

  /**
   * 为指定钱包地址生成新的 Nonce（用于防重放签名认证）
   * @param walletAddress 钱包地址
   * @param purpose       Nonce 用途 (login/bind/unbind)
   * @param expireMinutes 有效期（分钟），默认 5 分钟
   * @returns Nonce 记录
   */
  async createWalletNonce(
    walletAddress: string,
    purpose: string = 'login',
    expireMinutes: number = 5
  ): Promise<WalletNonceInfo> {
    const nonce = randomBytes(32).toString('hex');
    const expiredAt = new Date(Date.now() + expireMinutes * 60 * 1000);

    // 清除该地址之前的过期 nonce
    await this.prisma.walletNonce.updateMany({
      where: {
        walletAddress: walletAddress.toLowerCase(),
        used: false,
        expiredAt: { lt: new Date() },
      },
      data: { used: true },
    });

    const record = await this.prisma.walletNonce.create({
      data: {
        walletAddress: walletAddress.toLowerCase(),
        nonce,
        purpose,
        expiredAt,
      },
    });

    this.logger.log(
      `[createWalletNonce] 创建 Nonce | addr: ${walletAddress.substring(0, 10)}... purpose: ${purpose}`
    );

    return {
      id: record.id,
      walletAddress: record.walletAddress,
      nonce: record.nonce,
      purpose: record.purpose,
      expiredAt: record.expiredAt,
      used: record.used,
      createdAt: record.createdAt,
    };
  }

  /**
   * 验证并消耗一个 Wallet Nonce
   * @param walletAddress 钱包地址
   * @param nonce         Nonce 值
   * @param signature     用该钱包私钥对 nonce 的签名
   * @returns 验签是否通过
   */
  async verifyAndConsumeNonce(
    walletAddress: string,
    nonce: string,
    signature: string
  ): Promise<boolean> {
    const normalizedAddr = walletAddress.toLowerCase();

    // 1. 查找 Nonce 记录
    const record = await this.prisma.walletNonce.findFirst({
      where: {
        walletAddress: normalizedAddr,
        nonce,
        used: false,
        expiredAt: { gt: new Date() },
      },
    });

    if (!record) {
      this.logger.warn(`[verifyAndConsumeNonce] 无效或已过期的 Nonce | addr: ${normalizedAddr}`);
      return false;
    }

    // 2. 验证签名
    const isValidSig = await this.verifyECDSASignature(nonce, signature, normalizedAddr);
    if (!isValidSig) {
      this.logger.warn(`[verifyAndConsumeNonce] 签名验证失败 | addr: ${normalizedAddr}`);
      return false;
    }

    // 3. 标记 Nonce 为已使用
    await this.prisma.walletNonce.update({
      where: { id: record.id },
      data: { used: true },
    });

    this.logger.log(`[verifyAndConsumeNonce] Nonce 验证通过并已消耗`);
    return true;
  }

  /**
   * 获取钱包地址当前有效 Nonce
   * @param walletAddress 钱包地址
   * @returns 最新的有效 Nonce 信息
   */
  async getWalletNonce(walletAddress: string): Promise<WalletNonceInfo | null> {
    const record = await this.prisma.walletNonce.findFirst({
      where: {
        walletAddress: walletAddress.toLowerCase(),
        used: false,
        expiredAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) return null;

    return {
      id: record.id,
      walletAddress: record.walletAddress,
      nonce: record.nonce,
      purpose: record.purpose,
      expiredAt: record.expiredAt,
      used: record.used,
      createdAt: record.createdAt,
    };
  }

  // ==================== 统计数据 ====================

  /**
   * 获取区块链模块整体统计数据
   * @returns 统计概览对象
   */
  async getStats(): Promise<{
    totalDIDs: number;
    totalSBTs: number;
    totalEvidences: number;
    totalSignatures: number;
    todayEvidences: number;
    weeklyTxs: number;
    sbtByType: Record<string, number>;
    didByStatus: Record<string, number>;
  }> {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

    const [
      totalDIDs,
      totalSBTs,
      totalEvidences,
      totalSignatures,
      todayEvidences,
      weeklyTxs,
      sbtGroupByType,
      didGroupByStatus,
    ] = await Promise.all([
      this.prisma.didIdentity.count(),
      this.prisma.sbtCredential.count({ where: { status: 'active' } }),
      this.prisma.blockchainEvidence.count(),
      this.prisma.eSignature.count({ where: { isValid: true } }),
      this.prisma.blockchainEvidence.count({
        where: { createdAt: { gte: todayStart } },
      }),
      this.prisma.blockchainEvidence.count({
        where: { createdAt: { gte: weekAgo } },
      }),
      this.prisma.sbtCredential.groupBy({
        by: ['credentialType'],
        _count: true,
        where: { status: 'active' },
      }),
      this.prisma.didIdentity.groupBy({
        by: ['status'],
        _count: true,
      }),
    ]);

    const sbtByType: Record<string, number> = {};
    sbtGroupByType.forEach((item) => {
      sbtByType[item.credentialType] = item._count;
    });

    const didByStatus: Record<string, number> = {};
    didGroupByStatus.forEach((item) => {
      didByStatus[item.status] = item._count;
    });

    return {
      totalDIDs,
      totalSBTs,
      totalEvidences,
      totalSignatures,
      todayEvidences,
      weeklyTxs,
      sbtByType,
      didByStatus,
    };
  }

  // ==================== 工具方法 ====================

  /**
   * 校验以太坊地址格式是否合法
   * @param address 待校验地址
   * @returns 是否为有效的以太坊地址
   */
  isValidAddress(address: string): boolean {
    try {
      ethers.getAddress(address);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 规范化以太坊地址（checksum 格式）
   * @param address 输入地址
   * @returns checksum 地址
   */
  normalizeAddress(address: string): string {
    return ethers.getAddress(address).toLowerCase();
  }

  /**
   * 生成模拟交易结果（Mock 模式专用）
   * @param operation 操作名称标识
   * @returns 模拟的 TxResult
   */
  private mockTxResult(operation: string): TxResult {
    const txHash = `0x${randomBytes(32).toString('hex')}`;
    const blockNumber = Math.floor(Math.random() * 50000000) + 50000000;

    this.logger.log(`[Mock] ${operation} 模拟成功 | txHash: ${txHash.substring(0, 18)}...`);

    return {
      txHash,
      blockNumber,
      gasUsed: BigInt(Math.floor(Math.random() * 200000) + 50000),
      status: TxStatus.CONFIRMED,
    };
  }

  /**
   * 获取当前配置（只读）
   * @returns 区块链配置快照
   */
  getConfig(): Readonly<BlockchainConfig> {
    return this.config as Readonly<BlockchainConfig>;
  }

  /**
   * 检查是否处于 Mock 模式
   * @returns 是否为 Mock 模式
   */
  isMockMode(): boolean {
    return this.config.isMockMode;
  }
}
