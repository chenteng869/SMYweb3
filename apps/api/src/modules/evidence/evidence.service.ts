import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { EvidenceRecord } from '../blockchain/interfaces/blockchain.types';
import { createHash, randomBytes } from 'crypto';

/**
 * 区块链存证增强服务
 *
 * 提供文件存证的端到端能力：
 * - 文件上传 → SHA256 计算 → IPFS/MinIO 存储 → 链上哈希 → 数据库记录
 * - 文件完整性验证（比对 SHA256）
 * - 存证记录查询与统计
 *
 * 与 BlockchainService + MinioService + Prisma 深度集成
 */
@Injectable()
export class EvidenceService {
  private readonly logger = new Logger(EvidenceService.name);

  /** 区块链 RPC 配置 */
  private readonly rpcUrl: string;
  /** 合约地址 */
  private readonly contractAddress: string;
  /** 签名私钥 */
  private readonly privateKey: string;
  /** 链 ID */
  private readonly chainId: number;
  /** 开发模式标志 */
  private readonly devMode: boolean;

  constructor(
    private prisma: PrismaService,
    private minio: MinioService,
    private configService: ConfigService,
    private blockchain: BlockchainService
  ) {
    this.rpcUrl = this.configService.get<string>('BLOCKCHAIN_RPC_URL', '')!;
    this.contractAddress = this.configService.get<string>('BLOCKCHAIN_CONTRACT_ADDRESS', '')!;
    this.privateKey = this.configService.get<string>('BLOCKCHAIN_PRIVATE_KEY', '')!;
    this.chainId = this.configService.get<number>('BLOCKCHAIN_CHAIN_ID', 137);
    this.devMode = !this.rpcUrl || !this.contractAddress || !this.privateKey;

    if (this.devMode) {
      this.logger.warn('⚠️  存证服务运行在开发模式（Mock 区块链）');
    } else {
      this.logger.log(
        `✅ 存证服务初始化完成 | ChainId: ${this.chainId} | Contract: ${this.contractAddress}`
      );
    }
  }

  // ==================== 核心功能：文件存证 ====================

  /**
   * 存储文件证据到区块链
   *
   * 完整流程：
   * 1. 计算文件 SHA-256 哈希
   * 2. 上传原始文件到 MinIO（如需）
   * 3. 将哈希提交到区块链智能合约
   * 4. 在 BlockchainEvidence 表中创建记录
   *
   * @param fileBuffer 文件二进制内容
   * @param fileName   原始文件名
   * @param userId     操作用户 ID
   * @param didId      关联 DID ID（可选）
   * @param evidenceType 存证类型 (document/signature/report)
   * @returns 存证记录（含链上 txHash）
   */
  async storeEvidence(
    fileBuffer: Buffer,
    fileName: string,
    userId: number,
    didId?: number,
    evidenceType: string = 'document'
  ): Promise<EvidenceRecord> {
    this.logger.log(
      `[storeEvidence] 开始存证 | fileName=${fileName} size=${fileBuffer.length} bytes`
    );

    // 1. 计算 SHA-256 哈希
    const fileHash = this.calculateFileHash(fileBuffer);
    this.logger.debug(`[storeEvidence] 文件哈希: ${fileHash}`);

    // 2. 检查是否已存证（防止重复上链）
    const existing = await this.prisma.blockchainEvidence.findFirst({
      where: { fileHash },
    });
    if (existing) {
      this.logger.warn(`[storeEvidence] 该文件已存证: evidenceId=${existing.id}`);
      throw new BadRequestException('该文件已完成存证，无需重复操作');
    }

    // 3. 上传文件到 MinIO 并获取存储记录
    let fileId: number;
    try {
      const objectName = `evidence/${Date.now()}_${fileName.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
      const uploadResult = await this.minio.upload('smyweb3-files', objectName, fileBuffer, {
        contentType: this.getMimeType(fileName),
        size: fileBuffer.length,
      });

      // 创建 FileStorage 记录
      const fileRecord = await this.prisma.fileStorage.create({
        data: {
          fileName,
          originalName: fileName,
          mimeType: this.getMimeType(fileName),
          sizeBytes: BigInt(fileBuffer.length),
          storagePath: objectName,
          hashSha256: fileHash,
          bucket: 'smyweb3-files',
          uploadedBy: userId,
        },
      });

      fileId = fileRecord.id;
      this.logger.log(`[storeEvidence] 文件已存储至 MinIO | fileId=${fileId}`);
    } catch (uploadError: any) {
      this.logger.error(`[storeEvidence] 文件存储失败: ${uploadError.message}`);
      // 开发模式下允许无 MinIO 继续
      if (!this.devMode) {
        throw new BadRequestException(`文件存储失败: ${uploadError.message}`);
      }
      // 创建虚拟 FileStorage 记录
      const virtualFile = await this.prisma.fileStorage.create({
        data: {
          fileName,
          originalName: fileName,
          mimeType: this.getMimeType(fileName),
          sizeBytes: BigInt(fileBuffer.length),
          storagePath: `mock/${fileName}`,
          hashSha256: fileHash,
          bucket: 'smyweb3-mock',
          uploadedBy: userId,
        },
      });
      fileId = virtualFile.id;
    }

    // 4. 上链存储哈希
    let txResult;
    try {
      txResult = await this.blockchain.storeHashOnChain(
        fileHash,
        JSON.stringify({
          fileName,
          fileSize: fileBuffer.length,
          evidenceType,
          userId,
          timestamp: new Date().toISOString(),
        })
      );
      this.logger.log(
        `[storeEvidence] 哈希上链成功 | txHash=${txResult.txHash} evidenceId=${txResult.evidenceId}`
      );
    } catch (chainError: any) {
      this.logger.warn(`[storeEvidence] 上链失败，使用Mock数据 | 原因: ${chainError.message}`);
      if (!this.devMode) {
        throw new BadRequestException(`存证上链失败: ${chainError.message}`);
      }
      const mockTxHash = `0x${randomBytes(32).toString('hex')}`;
      txResult = {
        txHash: mockTxHash,
        blockNumber: Math.floor(Date.now() / 1000),
        evidenceId: Math.floor(Math.random() * 1000000) + 1,
        status: 'confirmed' as any,
      };
      this.logger.warn(`[storeEvidence] ⚠️ Mock模式: 生成虚拟交易Hash=${mockTxHash}`);
    }

    // 5. 创建存证记录
    const evidence = await this.prisma.blockchainEvidence.create({
      data: {
        fileId,
        fileHash,
        txHash: txResult.txHash,
        blockNumber: BigInt(txResult.blockNumber),
        contractAddress: this.contractAddress || null,
        chainId: this.chainId,
        didId: didId || null,
        evidenceType,
        metadata: JSON.stringify({
          fileName,
          fileSize: fileBuffer.length,
          mimeType: this.getMimeType(fileName),
          evidenceType,
          storedAt: new Date().toISOString(),
        }),
        isVerified: true,
        verifiedAt: new Date(),
      },
    });

    this.logger.log(
      `[storeEvidence] 存证完成 | evidenceId=${evidence.id} txHash=${evidence.txHash}`
    );

    return this.mapToEvidenceRecord(evidence);
  }

  /**
   * 通过已有文件 ID 创建存证记录（Controller 入口）
   *
   * 基于已上传至 MinIO 的文件记录创建区块链存证，
   * 复用 FileStorage 中已计算的 SHA256 哈希。
   *
   * @param fileId   文件存储记录 ID
   * @param didId    关联 DID（可选）
   * @param userId   操作用户 ID
   * @returns 存证记录
   */
  async createEvidence(
    fileId: number,
    didId: number | undefined,
    userId: number,
    evidenceType: string = 'document'
  ): Promise<EvidenceRecord> {
    // 1. 查找文件存储记录
    const fileRecord = await this.prisma.fileStorage.findUnique({
      where: { id: fileId },
    });

    if (!fileRecord) {
      throw new NotFoundException(`文件记录不存在: fileId=${fileId}`);
    }

    // 2. 检查是否已存证（防止重复上链）
    const existing = await this.prisma.blockchainEvidence.findFirst({
      where: { fileId },
    });
    if (existing) {
      this.logger.warn(`[createEvidence] 该文件已存证: evidenceId=${existing.id}`);
      throw new BadRequestException('该文件已完成存证，无需重复操作');
    }

    // 3. 上链存储哈希（使用已存储的 SHA256）
    let txResult;
    try {
      txResult = await this.blockchain.storeHashOnChain(
        fileRecord.hashSha256,
        JSON.stringify({
          fileName: fileRecord.fileName,
          fileSize: Number(fileRecord.sizeBytes),
          evidenceType,
          userId,
          timestamp: new Date().toISOString(),
        })
      );
      this.logger.log(
        `[createEvidence] 哈希上链成功 | txHash=${txResult.txHash} evidenceId=${txResult.evidenceId}`
      );
    } catch (chainError: any) {
      this.logger.error(`[createEvidence] 上链失败: ${chainError.message}`);
      if (!this.devMode) {
        throw new BadRequestException(`存证上链失败: ${chainError.message}`);
      }
      txResult = {
        txHash: `0x${randomBytes(32).toString('hex')}`,
        blockNumber: Math.floor(Date.now() / 1000),
        evidenceId: Math.floor(Math.random() * 1000000) + 1,
        status: 'confirmed' as any,
      };
    }

    // 4. 创建存证记录
    const evidence = await this.prisma.blockchainEvidence.create({
      data: {
        fileId,
        fileHash: fileRecord.hashSha256,
        txHash: txResult.txHash,
        blockNumber: BigInt(txResult.blockNumber),
        contractAddress: this.contractAddress || null,
        chainId: this.chainId,
        didId: didId || null,
        evidenceType,
        metadata: JSON.stringify({
          fileName: fileRecord.fileName,
          fileSize: Number(fileRecord.sizeBytes),
          mimeType: fileRecord.mimeType,
          evidenceType,
          storedAt: new Date().toISOString(),
        }),
        isVerified: true,
        verifiedAt: new Date(),
      },
    });

    this.logger.log(
      `[createEvidence] 存证完成 | evidenceId=${evidence.id} txHash=${evidence.txHash}`
    );

    return this.mapToEvidenceRecord(evidence);
  }

  /**
   * 按文件ID查询存证记录
   * @param fileId 文件存储 ID
   * @returns 关联的存证记录列表
   */
  async getEvidenceByFileId(fileId: number): Promise<EvidenceRecord[]> {
    const records = await this.prisma.blockchainEvidence.findMany({
      where: { fileId },
      orderBy: { createdAt: 'desc' },
    });
    return records.map((r) => this.mapToEvidenceRecord(r));
  }

  /**
   * 按交易哈希查询存证记录
   * @param txHash 链上交易哈希
   * @returns 存证记录
   */
  async getEvidenceByTxHash(txHash: string): Promise<EvidenceRecord | null> {
    const record = await this.prisma.blockchainEvidence.findFirst({
      where: { txHash },
      include: { file: true },
    });
    return record ? this.mapToEvidenceRecord(record) : null;
  }

  /** 生成公开验证链接 */
  generateProofUrl(txHash: string): string {
    return `${this.configService.get<string>('APP_URL', 'https://smyweb3.local')}/evidence/proof/${txHash}`;
  }

  // ==================== 核心功能：验证存证 ====================

  /**
   * 验证文件未被篡改
   *
   * 通过重新计算文件的 SHA-256 并与存证记录比对来验证完整性
   *
   * @param fileBuffer 待验证的文件内容
   * @returns 验证结果（是否匹配、存证信息）
   */
  async verifyEvidence(fileBuffer: Buffer): Promise<{
    isValid: boolean;
    evidence: EvidenceRecord | null;
    computedHash: string;
  }> {
    // 1. 计算当前文件哈希
    const computedHash = this.calculateFileHash(fileBuffer);
    this.logger.log(`[verifyEvidence] 计算哈希: ${computedHash}`);

    // 2. 查找存证记录
    const evidence = await this.prisma.blockchainEvidence.findFirst({
      where: { fileHash: computedHash },
      include: { file: true },
    });

    if (!evidence) {
      return { isValid: false, evidence: null, computedHash };
    }

    // 3. 可选：链上二次验证
    let onChainMatch = true;
    if (!this.devMode) {
      try {
        const chainVerify = await this.blockchain.verifyHashOnChain(computedHash);
        onChainMatch = chainVerify.exists;
      } catch (chainErr: any) {
        this.logger.warn(`[verifyEvidence] 链上验证跳过: ${chainErr.message}`);
      }
    }

    const isValid = onChainMatch && evidence.isVerified;

    // 4. 更新验证时间
    if (isValid) {
      await this.prisma.blockchainEvidence.update({
        where: { id: evidence.id },
        data: { verifiedAt: new Date(), isVerified: true },
      });
    }

    return {
      isValid,
      evidence: this.mapToEvidenceRecord(evidence),
      computedHash,
    };
  }

  // ==================== 查询功能 ====================

  /**
   * 获取用户的存证列表（分页）
   * @param userId 用户 ID
   * @param page   页码
   * @param limit  每页条数
   * @returns 分页存证列表
   */
  async getUserEvidences(
    userId: number,
    page: number = 1,
    limit: number = 20
  ): Promise<{ items: EvidenceRecord[]; total: number; page: number; pageSize: number }> {
    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      this.prisma.blockchainEvidence.findMany({
        where: { didId: userId },
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
        include: {
          file: { select: { id: true, fileName: true, sizeBytes: true, mimeType: true } },
        },
      }),
      this.prisma.blockchainEvidence.count({ where: { didId: userId } }),
    ]);

    return {
      items: items.map((e) => this.mapToEvidenceRecord(e)),
      total,
      page,
      pageSize: limit,
    };
  }

  /**
   * 获取存证详情
   * @param evidenceId 存证记录 ID
   * @returns 完整存证记录
   */
  async getEvidenceDetail(evidenceId: number): Promise<EvidenceRecord> {
    const evidence = await this.prisma.blockchainEvidence.findUnique({
      where: { id: evidenceId },
      include: {
        file: true,
        did: { select: { id: true, did: true } },
        documents: { select: { id: true, name: true } },
      },
    });

    if (!evidence) {
      throw new NotFoundException(`存证记录不存在: id=${evidenceId}`);
    }

    return this.mapToEvidenceRecord(evidence);
  }

  // ==================== 存证证书生成 ====================

  /**
   * 生成存证证书（Markdown 格式）
   *
   * 根据存证记录生成标准格式的区块链存证证明文件，
   * 包含文件哈希、链上交易信息、时间戳等关键数据。
   *
   * @param evidenceId 存证记录 ID
   * @returns Markdown 格式的存证证书文本
   */
  async generateCertificate(evidenceId: number): Promise<{
    certificateId: string;
    content: string;
    format: string;
    generatedAt: Date;
    evidence: EvidenceRecord;
  }> {
    const evidence = await this.getEvidenceDetail(evidenceId);

    const certificateId = `CERT-${evidence.id}-${Date.now()}`;
    const explorerUrl = `${this.configService.get<string>('BLOCKCHAIN_EXPLORER_URL', 'https://polygonscan.com')}/tx/${evidence.txHash}`;

    const content = `# 区块链存证证书

**证书编号**: ${certificateId}
**存证编号**: EVD-${String(evidence.id).padStart(8, '0')}
**生成时间**: ${new Date().toISOString()}

---

## 一、存证信息

| 项目 | 内容 |
|------|------|
| 文件名称 | ${(evidence as any).file?.fileName || '未知'} |
| 文件大小 | ${evidence.metadata ? JSON.parse(evidence.metadata)?.fileSize || '-' : '-'} bytes |
| 文件哈希 (SHA-256) | \`${evidence.fileHash}\` |
| 存证类型 | ${evidence.evidenceType || 'document'} |
| 存证时间 | ${evidence.createdAt?.toISOString()} |

## 二、区块链信息

| 项目 | 内容 |
|------|------|
| 链上网络 | Polygon (Chain ID: ${evidence.chainId}) |
| 智能合约 | \`${evidence.contractAddress || 'N/A'}\` |
| 交易哈希 | \`${evidence.txHash}\` |
| 区块高度 | \`${String(evidence.blockNumber)}\` |
| 验证状态 | ${evidence.isVerified ? '✅ 已验证' : '⏳ 待验证'} |
| [查看链上记录](${explorerUrl}) | 点击在区块浏览器中查看 |

## 三、法律效力声明

本存证证书由 **WOPC Samoa Web3 平台** 通过区块链技术生成。

- 文件哈希已永久写入区块链，不可篡改
- 本证书可作为电子证据使用
- 可通过交易哈希在任何区块链浏览器上验证真实性

---

**技术支持**: WOPC Samoa Platform
**验证地址**: ${this.configService.get<string>('APP_URL', 'https://smyweb3.local')}/evidence/proof/${evidence.txHash}

---
*本证书由系统自动生成，仅供参考使用*
`;

    return {
      certificateId,
      content,
      format: 'markdown',
      generatedAt: new Date(),
      evidence,
    };
  }

  /**
   * 按 ID 验证存证有效性（链上比对 hash）
   * @param evidenceId 存证记录 ID
   * @returns 验证结果
   */
  async verifyEvidenceById(evidenceId: number): Promise<{
    isValid: boolean;
    evidence: EvidenceRecord | null;
    onChainMatch?: boolean;
  }> {
    const evidence = await this.prisma.blockchainEvidence.findUnique({
      where: { id: evidenceId },
      include: { file: true },
    });

    if (!evidence) {
      return { isValid: false, evidence: null };
    }

    let onChainMatch = true;
    if (!this.devMode && evidence.fileHash) {
      try {
        const chainVerify = await this.blockchain.verifyHashOnChain(evidence.fileHash);
        onChainMatch = chainVerify.exists;
      } catch (err: any) {
        this.logger.warn(`[verifyEvidenceById] 链上验证跳过: ${err.message}`);
      }
    }

    const isValid = onChainMatch && evidence.isVerified;

    // 更新验证时间
    if (isValid) {
      await this.prisma.blockchainEvidence.update({
        where: { id: evidenceId },
        data: { verifiedAt: new Date(), isVerified: true },
      });
    }

    return {
      isValid,
      evidence: this.mapToEvidenceRecord(evidence),
      onChainMatch,
    };
  }
  // ==================== 工具方法 ====================

  /**
   * 计算文件 SHA-256 哈希
   * @param fileBuffer 文件二进制内容
   * @returns 十六进制哈希字符串（小写，64字符）
   */
  calculateFileHash(fileBuffer: Buffer): string {
    return createHash('sha256').update(new Uint8Array(fileBuffer)).digest('hex');
  }

  /**
   * 根据文件扩展名获取 MIME 类型
   * @param fileName 文件名
   * @returns MIME 类型字符串
   */
  private getMimeType(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase();
    const mimeMap: Record<string, string> = {
      pdf: 'application/pdf',
      doc: 'application/msword',
      docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      xls: 'application/vnd.ms-excel',
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      png: 'image/png',
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      gif: 'image/gif',
      txt: 'text/plain',
      json: 'application/json',
      zip: 'application/zip',
    };
    return mimeMap[ext || ''] || 'application/octet-stream';
  }

  /**
   * 将 Prisma BlockchainEvidence 映射为 EvidenceRecord 接口
   */
  private mapToEvidenceRecord(record: any): EvidenceRecord {
    return {
      id: record.id,
      fileId: record.fileId,
      fileHash: record.fileHash,
      txHash: record.txHash,
      blockNumber: record.blockNumber,
      contractAddress: record.contractAddress,
      chainId: record.chainId,
      didId: record.didId,
      evidenceType: record.evidenceType,
      metadata: record.metadata,
      isVerified: record.isVerified,
      verifiedAt: record.verifiedAt,
      createdAt: record.createdAt,
    };
  }
}
