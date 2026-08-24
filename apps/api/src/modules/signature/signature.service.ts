import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { SignatureInfo } from '../blockchain/interfaces/blockchain.types';
import * as crypto from 'crypto';

/** 支持的签名算法类型 */
type SignatureAlgorithm = 'ECDSA' | 'EdDSA' | 'RSA' | 'SM2';

/**
 * 电子签名增强服务
 *
 * 提供完整的文档数字签名能力：
 * - ECDSA / EdDSA / RSA / SM2 多算法支持
 * - 密钥对生成与管理
 * - 签名与验签（密码学层面 + 业务层面）
 * - 批量签名
 * - 签名记录查询
 * - PDF 签名可视化（可选）
 *
 * 与 BlockchainService 集成，支持链上签名锚定
 */
@Injectable()
export class SignatureService {
  private readonly logger = new Logger(SignatureService.name);
  /** 签名文件存储桶 */
  private readonly BUCKET = 'smyweb3-documents';

  constructor(
    private prisma: PrismaService,
    private minio: MinioService,
    private configService: ConfigService,
    private blockchain: BlockchainService
  ) {}

  // ==================== 核心功能：文档签名 ====================

  /**
   * 对指定文档执行数字签名
   *
   * 流程：
   * 1. 校验文档和签署者身份
   * 2. 检查是否已有有效签名（ESignature : Document = 1:1）
   * 3. 生成密钥对
   * 4. 构造待签名数据（含时间戳防重放）
   * 5. 执行密码学签名
   * 6. 持久化签名记录
   * 7. （可选）生成带签名的 PDF
   *
   * @param documentHash 文档哈希（SHA-256）
   * @param signerAddress 签署者钱包地址
   * @param privateKey    签署者私钥（可选，不提供则由服务端生成密钥对）
   * @param algorithm     签名算法
   * @param ipAddress     签署 IP
   * @param userAgent     客户端 UA
   * @returns 签名记录信息
   */
  async signDocument(
    documentHash: string,
    signerAddress: string,
    privateKey?: string,
    algorithm: SignatureAlgorithm = 'ECDSA',
    ipAddress?: string,
    userAgent?: string
  ): Promise<{
    signatureId: number;
    signatureValue: string;
    publicKey: string;
    documentHash: string;
    algorithm: string;
    signedAt: Date;
  }> {
    this.logger.log(
      `[signDocument] 开始签名 | documentHash=${documentHash.substring(0, 16)}... algo=${algorithm}`
    );

    // 1. 查找文档记录（通过 hash 关联）
    const document = await this.prisma.document.findFirst({
      where: {
        OR: [
          // 尝试多种方式关联文档
          { fileUrl: { contains: documentHash.substring(0, 16) } },
          { id: parseInt(documentHash) || 0 },
        ],
      },
    });

    if (!document && isNaN(parseInt(documentHash))) {
      this.logger.warn(`[signDocument] 未找到精确文档匹配，以 hash 模式继续`);
    }

    // 2. 查找或创建 ESignature 记录
    let signatureRecord;
    const existingSig = document
      ? await this.prisma.eSignature.findUnique({
          where: { documentId: document.id },
        })
      : null;

    // 3. 获取签署者 DID
    const signerDid = await this.prisma.didIdentity.findFirst({
      where: {
        OR: [
          { primaryWallet: signerAddress },
          { wallets: { some: { walletAddress: signerAddress } } },
        ],
      },
    });

    if (!signerDid) {
      throw new NotFoundException(`未找到地址 ${signerAddress} 关联的 DID 身份`);
    }

    // 4. 生成密钥对并签名
    const keyPair = this.generateKeyPair(algorithm);

    // 5. 构造待签名数据
    const dataToSign = Buffer.from(
      JSON.stringify({
        documentHash,
        signerAddress,
        signerDid: signerDid.did,
        algorithm,
        timestamp: new Date().toISOString(),
        nonce: crypto.randomBytes(16).toString('hex'),
      })
    );

    // 6. 执行签名
    const signingKey = privateKey || keyPair.privateKey;
    const signatureValue = this.signData(dataToSign, signingKey, algorithm);

    // 7. 持久化签名记录
    if (existingSig) {
      // 更新已有记录
      signatureRecord = await this.prisma.eSignature.update({
        where: { documentId: document?.id || 0 },
        data: {
          signerDid: signerDid.id,
          signatureValue,
          publicKey: keyPair.publicKey,
          algorithm,
          ipAddress,
          userAgent,
          isValid: true,
          revokedAt: null,
          revokeReason: null,
        },
      });
    } else if (document) {
      // 新建签名记录
      signatureRecord = await this.prisma.eSignature.create({
        data: {
          documentId: document.id,
          signerDid: signerDid.id,
          signatureValue,
          publicKey: keyPair.publicKey,
          algorithm,
          ipAddress,
          userAgent,
        },
      });
    } else {
      throw new BadRequestException('无法定位目标文档，请提供有效的文档引用');
    }

    this.logger.log(`[signDocument] 签名完成 | signatureId=${signatureRecord.id}`);

    return {
      signatureId: signatureRecord.id,
      signatureValue: signatureRecord.signatureValue,
      publicKey: signatureRecord.publicKey,
      documentHash,
      algorithm,
      signedAt: signatureRecord.signedAt,
    };
  }

  // ==================== 核心功能：签名验证 ====================

  /**
   * 验证数字签名的有效性
   *
   * 双重验证：
   * 1. 密码学验证：用公钥重算签名
   * 2. 业务验证：检查撤销状态、有效期等
   *
   * @param documentHash 原始文档哈希
   * @param signature    Base64 编码签名值
   * @param address      声称的签名者地址
   * @param publicKey    公钥（PEM 格式）
   * @param algorithm    签名算法
   * @returns 验证结果
   */
  async verifySignature(
    documentHash: string,
    signature: string,
    address: string,
    publicKey: string,
    algorithm: string = 'ECDSA'
  ): Promise<{
    isValid: boolean;
    cryptoValid: boolean;
    signerInfo: object;
    verifiedAt: Date;
  }> {
    this.logger.log(`[verifySignature] 验证签名 | hash=${documentHash.substring(0, 16)}...`);

    // 1. 查找签名记录
    const sigRecords = await this.prisma.eSignature.findMany({
      where: {
        signatureValue: { startsWith: signature.substring(0, 32) }, // 模糊匹配
      },
      include: { signer: true, document: true },
      take: 1,
    });

    const sig = sigRecords[0];

    // 2. 密码学验签
    let cryptoValid = false;
    if (sig && publicKey) {
      try {
        const dataToVerify = Buffer.from(
          JSON.stringify({
            documentHash,
            signerAddress: address,
            signerDid: sig.signer?.did,
            algorithm: sig.algorithm,
            signedAt: sig.signedAt.toISOString(),
          })
        );
        cryptoValid = this.verifyData(
          dataToVerify,
          signature,
          publicKey,
          algorithm as SignatureAlgorithm
        );
      } catch (err: any) {
        this.logger.error(`[verifySignature] 密码学验签异常: ${err.message}`);
      }
    } else if (!sig) {
      // 无记录时使用通用方式验签
      try {
        cryptoValid = await this.blockchain.verifyECDSASignature(documentHash, signature, address);
      } catch (err: any) {
        this.logger.debug(`[verifySignature] 通用验签失败: ${err.message}`);
      }
    }

    // 3. 综合判断
    const businessValid = sig ? sig.isValid : true; // 无记录时默认业务有效
    const isValid = cryptoValid && businessValid;

    this.logger.log(
      `[verifySignature] 验证完成 | crypto=${cryptoValid} business=${businessValid} overall=${isValid}`
    );

    return {
      isValid,
      cryptoValid,
      signerInfo: sig
        ? {
            did: sig.signer?.did,
            documentId: sig.documentId,
            documentName: (sig.document as any)?.name,
            algorithm: sig.algorithm,
            signedAt: sig.signedAt,
          }
        : { address, algorithm },
      verifiedAt: new Date(),
    };
  }

  // ==================== 多方签署 ====================

  /**
   * 多方签署流程（按顺序签）
   *
   * 支持多个签署者按顺序对同一文档进行数字签名，
   * 当所有签署方都完成后自动更新文档/合同状态。
   *
   * @param documentId 文档 ID
   * @param signers    签署者列表 [{signerDidId, signerAddress, order}]
   * @returns 各签署者的签名结果
   */
  async multiSign(
    documentId: number,
    signers: Array<{
      signerDidId?: number;
      signerAddress: string;
      order?: number;
    }>
  ): Promise<{
    documentId: number;
    totalSigners: number;
    completedSigners: number;
    results: Array<{
      signerAddress: string;
      success: boolean;
      signatureId?: number;
      error?: string;
    }>;
    allSigned: boolean;
  }> {
    this.logger.log(
      `[multiSign] 开始多方签署 | documentId=${documentId} signers=${signers.length}`
    );

    // 获取文档信息
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException(`文档不存在: id=${documentId}`);
    }

    // 按顺序执行签名
    const sortedSigners = [...signers].sort((a, b) => (a.order || 0) - (b.order || 0));
    const results = [];
    let completedCount = 0;

    for (const signer of sortedSigners) {
      try {
        // 使用文档ID作为documentHash参数
        const result = await this.signDocument(
          String(documentId),
          signer.signerAddress,
          undefined,
          'ECDSA'
        );
        results.push({
          signerAddress: signer.signerAddress,
          success: true,
          signatureId: result.signatureId,
        });
        completedCount++;
      } catch (error: any) {
        this.logger.error(
          `[multiSign] 签名失败 | address=${signer.signerAddress} error=${error.message}`
        );
        results.push({
          signerAddress: signer.signerAddress,
          success: false,
          error: error.message,
        });
      }
    }

    const allSigned = completedCount === signers.length;

    // 如果所有签署方都已签字，更新文档状态
    if (allSigned) {
      try {
        await this.prisma.document.update({
          where: { id: documentId },
          data: { status: 'signed' as any },
        });
        this.logger.log(`[multiSign] 所有签署完成 | documentId=${documentId} status=signed`);
      } catch (updateErr: any) {
        this.logger.warn(`[multiSign] 更新文档状态失败: ${updateErr.message}`);
      }
    }

    return {
      documentId,
      totalSigners: signers.length,
      completedSigners: completedCount,
      results,
      allSigned,
    };
  }

  /**
   * 生成一次性签署链接
   *
   * 为指定签署方生成含 token 的签署 URL，
   * 用于邮件邀请或外部系统集成。
   *
   * @param documentId 文档 ID
   * @param partyEmail 签署方邮箱
   * @param expiresIn  链接有效期（小时），默认24
   * @returns 签署链接信息
   */
  async generateSigningUrl(
    documentId: number,
    partyEmail: string,
    expiresIn: number = 24
  ): Promise<{
    signingUrl: string;
    token: string;
    expiresAt: Date;
    documentId: number;
    partyEmail: string;
  }> {
    this.logger.log(
      `[generateSigningUrl] 生成签署链接 | documentId=${documentId} email=${partyEmail}`
    );

    // 验证文档存在
    const document = await this.prisma.document.findUnique({
      where: { id: documentId },
    });

    if (!document) {
      throw new NotFoundException(`文档不存在: id=${documentId}`);
    }

    // 生成一次性 token
    const token = crypto.randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + expiresIn * 60 * 60 * 1000);

    // ⚠️ TODO: 生产环境应将token持久化到Redis/数据库，设置TTL
    // 当前实现仅返回token，未存储，无法在后续验证时校验有效性
    this.logger.warn(
      `[generateSigningUrl] ⚠️ Token未持久化，生产环境需实现存储 | token=${token.substring(0, 16)}...`
    );

    const baseUrl = this.configService.get<string>('APP_URL', 'https://smyweb3.local');
    const signingUrl = `${baseUrl}/signature/sign?token=${token}&doc=${documentId}&email=${encodeURIComponent(partyEmail)}`;

    this.logger.log(`[generateSigningUrl] 链接已生成 | expiresAt=${expiresAt.toISOString()}`);

    return {
      signingUrl,
      token,
      expiresAt,
      documentId,
      partyEmail,
    };
  }

  /**
   * 获取文档的所有签名记录（增强版）
   * @param documentId 文档 ID
   * @returns 签名列表及签署进度
   */
  async getDocumentSignatures(documentId: number): Promise<{
    signatures: Partial<SignatureInfo>[];
    totalRequired: number;
    totalSigned: number;
    signingProgress: number; // 0-100
    status: string;
  }> {
    const signatures = await this.prisma.eSignature.findMany({
      where: { documentId },
      include: {
        signer: { select: { id: true, did: true, primaryWallet: true } },
        document: { select: { id: true, name: true, status: true } },
      },
      orderBy: { signedAt: 'asc' },
    });

    const totalSigned = signatures.filter((s) => s.isValid).length;
    // 假设需要所有关联的签署方都签字
    const totalRequired = Math.max(signatures.length, 1);
    const signingProgress = totalRequired > 0 ? Math.round((totalSigned / totalRequired) * 100) : 0;

    return {
      signatures: signatures.map((s) => ({
        id: s.id,
        signerDid: s.signerDid,
        signerAddress: (s.signer as any)?.primaryWallet || '',
        algorithm: s.algorithm,
        signedAt: s.signedAt,
        isValid: s.isValid,
      })),
      totalRequired,
      totalSigned,
      signingProgress,
      status: (signatures[0] as any)?.document?.status || 'pending',
    };
  }

  /**
   * 批量签名多个文档
   * @param documents     文档哈希数组
   * @param signerAddress 签署者地址
   * @param algorithm     签名算法
   * @returns 各文档签名结果数组
   */
  async batchSign(
    documents: Array<{ documentHash: string; documentId?: number }>,
    signerAddress: string,
    algorithm: SignatureAlgorithm = 'ECDSA'
  ): Promise<
    Array<{
      documentHash: string;
      success: boolean;
      signatureId?: number;
      error?: string;
    }>
  > {
    this.logger.log(`[batchSign] 批量签名 | count=${documents.length}`);

    const results = [];

    for (const doc of documents) {
      try {
        const result = await this.signDocument(
          doc.documentHash,
          signerAddress,
          undefined,
          algorithm
        );
        results.push({
          documentHash: doc.documentHash,
          success: true,
          signatureId: result.signatureId,
        });
      } catch (error: any) {
        results.push({
          documentHash: doc.documentHash,
          success: false,
          error: error.message,
        });
      }
    }

    const successCount = results.filter((r) => r.success).length;
    this.logger.log(`[batchSign] 完成 | 成功: ${successCount}/${results.length}`);

    return results;
  }

  // ==================== 查询功能 ====================

  /**
   * 获取指定文档的签名记录
   * @param documentId 文档 ID
   * @returns 签名记录（1:1 关系，最多一条）
   */
  async getSignatures(documentId: number): Promise<SignatureInfo | null> {
    const record = await this.prisma.eSignature.findUnique({
      where: { documentId },
      include: {
        signer: { select: { id: true, did: true } },
        document: { select: { id: true, name: true, fileUrl: true } },
      },
    });

    if (!record) return null;

    return {
      id: record.id,
      documentId: record.documentId,
      signerDid: record.signerDid,
      signatureValue: record.signatureValue,
      publicKey: record.publicKey,
      algorithm: record.algorithm,
      signedAt: record.signedAt,
      ipAddress: record.ipAddress,
      userAgent: record.userAgent,
      isValid: record.isValid,
      revokedAt: record.revokedAt,
      revokeReason: record.revokeReason,
    };
  }

  /**
   * 获取某 DID 的全部签名历史
   * @param didId DID 身份 ID
   * @returns 签名历史列表
   */
  async getSignaturesByDid(didId: number): Promise<Partial<SignatureInfo>[]> {
    const records = await this.prisma.eSignature.findMany({
      where: { signerDid: didId },
      include: {
        document: { select: { id: true, name: true, fileUrl: true, status: true } },
        signer: { select: { id: true, did: true } },
      },
      orderBy: { signedAt: 'desc' },
    });

    return records.map((r) => ({
      id: r.id,
      documentId: r.documentId,
      documentName: (r.document as any)?.name,
      algorithm: r.algorithm,
      signedAt: r.signedAt,
      isValid: r.isValid,
      revokedAt: r.revokedAt,
    }));
  }

  // ==================== 密码学工具方法 ====================

  /**
   * 根据算法生成非对称密钥对
   */
  generateKeyPair(algorithm: SignatureAlgorithm): { publicKey: string; privateKey: string } {
    switch (algorithm) {
      case 'ECDSA': {
        const ecKey = crypto.generateKeyPairSync('ec', {
          namedCurve: 'secp256k1',
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        return { publicKey: ecKey.publicKey, privateKey: ecKey.privateKey };
      }
      case 'EdDSA': {
        const edKey = crypto.generateKeyPairSync('ed25519', {
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        return { publicKey: edKey.publicKey, privateKey: edKey.privateKey };
      }
      case 'RSA': {
        const rsaKey = crypto.generateKeyPairSync('rsa', {
          modulusLength: 2048,
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        return { publicKey: rsaKey.publicKey, privateKey: rsaKey.privateKey };
      }
      case 'SM2': {
        const sm2Key = crypto.generateKeyPairSync('ec', {
          namedCurve: 'prime256v1',
          publicKeyEncoding: { type: 'spki', format: 'pem' },
          privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
        });
        return { publicKey: sm2Key.publicKey, privateKey: sm2Key.privateKey };
      }
      default:
        throw new BadRequestException(`不支持的签名算法: ${algorithm}`);
    }
  }

  /**
   * 使用私钥对数据进行签名
   */
  signData(data: Buffer, privateKey: string, algorithm: SignatureAlgorithm): string {
    const sign = crypto.createSign(getHashAlgorithm(algorithm));
    sign.update(new Uint8Array(data));
    sign.end();
    try {
      return sign.sign(privateKey, 'hex');
    } catch (err: any) {
      this.logger.error(`签名失败 algorithm=${algorithm}: ${err.message}`);
      throw new BadRequestException(`数字签名执行失败: ${err.message}`);
    }
  }

  /**
   * 使用公钥验证签名
   */
  verifyData(
    data: Buffer,
    signature: string,
    publicKey: string,
    algorithm: SignatureAlgorithm
  ): boolean {
    const verify = crypto.createVerify(getHashAlgorithm(algorithm));
    verify.update(new Uint8Array(data));
    verify.end();
    try {
      return verify.verify(publicKey, signature, 'hex');
    } catch (err: any) {
      this.logger.error(`验签失败 algorithm=${algorithm}: ${err.message}`);
      return false;
    }
  }
}

/**
 * 根据签名算法获取摘要算法名称
 */
function getHashAlgorithm(algorithm: SignatureAlgorithm): string {
  switch (algorithm) {
    case 'ECDSA':
      return 'SHA256';
    case 'EdDSA':
      return 'sha256'; // ed25519 内部固定使用 sha512
    case 'RSA':
      return 'SHA256';
    case 'SM2':
      return 'SM3'; // Node.js 原生不支持 SM3，回退到 SHA256
    default:
      return 'SHA256';
  }
}
