/**
 * 区块链模块类型定义
 *
 * 定义 DID / SBT / 存证 / 签名相关的核心数据结构、枚举和接口
 * 与 Prisma Schema 中的 DidIdentity, SbtCredential, BlockchainEvidence, ESignature, WalletAccount, WalletNonce 模型对应
 */

// ==================== 枚举类型 ====================

/** 凭证类型枚举 — 对应 Solidity 合约中的 CredentialType */
export enum CredentialType {
  KYC_VERIFIED = 'KYC_VERIFIED', // KYC 已验证
  MEMBER = 'MEMBER', // 会员
  VIP = 'VIP', // VIP
  MERCHANT = 'MERCHANT', // 商户
  AML_CLEARED = 'AML_CLEARED', // AML 清算
  EXCHANGE_ALLOWED = 'EXCHANGE_ALLOWED', // 交易所许可
}

/** DID 状态枚举 */
export enum DIDStatus {
  PENDING = 'pending',
  CREATED = 'created',
  KYC_PENDING = 'kyc_pending',
  VERIFIED = 'verified',
  ACTIVE = 'active',
  RESTRICTED = 'restricted',
  FROZEN = 'frozen',
  REVOKED = 'revoked',
  DEACTIVATED = 'deactivated',
}

/** 交易状态枚举 */
export enum TxStatus {
  PENDING = 'pending',
  CONFIRMED = 'confirmed',
  FAILED = 'failed',
  REPLACED = 'replaced',
}

/** 链 ID 常量 */
export enum ChainId {
  ETHEREUM_MAINNET = 1,
  POLYGON_MAINNET = 137,
  POLYGON_AMOY = 80002,
  BSC_MAINNET = 56,
  BSC_TESTNET = 97,
  LOCAL = 31337,
}

// ==================== 核心接口定义 ====================

/** DID 记录信息（从链上或本地解析） */
export interface DIDRecord {
  /** DID 标识符，格式: did:zsdt:U{userId} */
  did: string;
  /** 关联的用户 ID */
  userId: number;
  /** 链上所有者地址 */
  owner: string;
  /** 控制器地址 */
  controller: string;
  /** DID 当前状态 */
  status: DIDStatus;
  /** KYC 验证状态 */
  kycStatus: string;
  /** 主钱包地址 */
  primaryWallet: string | null;
  /** 链上注册交易哈希 */
  chainTxHash: string | null;
  /** 激活时间 */
  activatedAt: Date | null;
  /** 创建时间 */
  createdAt: Date;
  /** 更新时间 */
  updatedAt: Date;
}

/** SBT 凭证信息 */
export interface SBTInfo {
  /** 数据库主键 ID */
  id: number;
  /** 关联用户 ID */
  userId: number;
  /** 关联 DID ID */
  didId: number | null;
  /** 绑定钱包地址 */
  walletAddress: string;
  /** 智能合约地址 */
  contractAddress: string | null;
  /** 链上 Token ID */
  tokenId: string | null;
  /** 凭证类型 */
  credentialType: CredentialType;
  /** 凭证等级 (standard/gold/platinum) */
  credentialLevel: string | null;
  /** 所在链 ID */
  chainId: string | null;
  /** 当前状态 (active/revoked/expired) */
  status: string;
  /** 铸造交易哈希 */
  txHash: string | null;
  /** 元数据 URI */
  metadataUri: string | null;
  /** 颁发者用户 ID */
  issuedBy: number | null;
  /** 颁发时间 */
  issuedAt: Date;
  /** 吊销者用户 ID */
  revokedBy: number | null;
  /** 吊销时间 */
  revokedAt: Date | null;
  /** 吊销原因 */
  revokeReason: string | null;
}

/** 区块链存证记录 */
export interface EvidenceRecord {
  /** 数据库主键 ID */
  id: number;
  /** 关联文件存储 ID */
  fileId: number;
  /** 文件 SHA-256 哈希 */
  fileHash: string;
  /** 链上交易哈希 */
  txHash: string;
  /** 区块号 */
  blockNumber: bigint;
  /** 合约地址 */
  contractAddress: string;
  /** 链 ID */
  chainId: number;
  /** 关联 DID ID */
  didId: number | null;
  /** 存证类型 (document/signature/report) */
  evidenceType: string;
  /** 元数据 JSON 字符串 */
  metadata: string | null;
  /** 是否已验证 */
  isVerified: boolean;
  /** 验证时间 */
  verifiedAt: Date | null;
  /** 创建时间 */
  createdAt: Date;
}

/** 电子签名信息 */
export interface SignatureInfo {
  /** 数据库主键 ID */
  id: number;
  /** 关联文档 ID */
  documentId: number;
  /** 签署者 DID ID */
  signerDid: number;
  /** Base64 编码签名值 */
  signatureValue: string;
  /** 公钥（PEM 格式） */
  publicKey: string;
  /** 签名算法 (ECDSA/RSA/EdDSA/SM2) */
  algorithm: string;
  /** 签署时间 */
  signedAt: Date;
  /** 签署 IP 地址 */
  ipAddress: string | null;
  /** 客户端 UA */
  userAgent: string | null;
  /** 是否有效 */
  isValid: boolean;
  /** 撤销时间 */
  revokedAt: Date | null;
  /** 撤销原因 */
  revokeReason: string | null;
}

/** 钱包 Nonce 记录 */
export interface WalletNonceInfo {
  /** 数据库主键 ID */
  id: number;
  /** 钱包地址 */
  walletAddress: string;
  /** Nonce 值（随机字符串） */
  nonce: string;
  /** Nonce 用途 (login/bind/unbind) */
  purpose: string;
  /** 过期时间 */
  expiredAt: Date;
  /** 是否已使用 */
  used: boolean;
  /** 创建时间 */
  createdAt: Date;
}

// ==================== 配置接口 ====================

/** 区块链服务配置 */
export interface BlockchainConfig {
  /** 是否为 Mock 模式（无真实 RPC 连接） */
  isMockMode: boolean;
  /** RPC 节点 URL */
  rpcUrl: string;
  /** 默认链 ID */
  chainId: ChainId;
  /** 私钥（仅服务端持有） */
  privateKey: string;
  /** SBT 合约地址 */
  sbtContractAddress: string;
  /** DID 注册表合约地址 */
  didContractAddress: string;
  /** 文件存证合约地址 */
  evidenceContractAddress: string;
  /** Gas 价格倍数（用于加速交易确认） */
  gasPriceMultiplier: number;
  /** 交易确认等待区块数 */
  confirmationBlocks: number;
  /** Alchemy/Infura API Key */
  apiKey: string;
}

// ==================== 请求/响应类型 ====================

/** 通用分页参数 */
export interface PaginationParams {
  page?: number;
  pageSize?: number;
}

/** 通用分页响应 */
export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** 链上交易结果 */
export interface TxResult {
  /** 交易哈希 */
  txHash: string;
  /** 区块号 */
  blockNumber: number;
  /** Gas 使用量（可选） */
  gasUsed?: bigint;
  /** 交易状态 */
  status: TxStatus;
  /** SBT Token ID（铸造时返回） */
  tokenId?: string | number;
  /** 存证 ID（存证时返回） */
  evidenceId?: string | number;
}

/** 统计数据概览 */
export interface BlockchainStats {
  /** 总 DID 数量 */
  totalDIDs: number;
  /** 总 SBT 凭证数量 */
  totalSBTs: number;
  /** 总存证数量 */
  totalEvidences: number;
  /** 总签名数量 */
  totalSignatures: number;
  /** 今日新增存证数 */
  todayEvidences: number;
  /** 本周新增交易数 */
  weeklyTxs: number;
  /** 各凭证类型分布 */
  sbtByType: Record<string, number>;
  /** 各状态 DID 分布 */
  didByStatus: Record<string, number>;
}
