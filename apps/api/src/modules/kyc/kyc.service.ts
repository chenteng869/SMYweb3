import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../common/prisma.service';
import { SumsubClient } from './sumsub/sumsub.client';
import { ApplicantStatus, ReviewResult, AccessTokenResponse } from './sumsub/sumsub.types';
import { AmlScreeningService, ScreeningResult } from './aml/aml-screening.service';
import {
  RiskCalculatorService,
  RiskLevel,
  RiskAssessmentResult,
} from './aml/risk-calculator.service';

// ============================================================
// KYC 状态常量
// ============================================================
export const KYC_STATUS = {
  UNVERIFIED: 'unverified',
  PENDING: 'pending',
  REVIEWING: 'reviewing',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  EXPIRED: 'expired',
} as const;

@Injectable()
export class KycService {
  private readonly logger = new Logger(KycService.name);
  private readonly mockMode: boolean;

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private sumsubClient: SumsubClient,
    private amlScreening: AmlScreeningService,
    private riskCalculator: RiskCalculatorService,
    private eventEmitter: EventEmitter2
  ) {
    this.mockMode = !this.configService.get<string>('SUMSUB_APP_TOKEN');

    if (this.mockMode) {
      this.logger.warn(`⚠️ KYC服务 Mock 模式已启用 — 所有Sumsub API调用将返回模拟数据`);
      this.logger.warn('   设置 SUMSUB_APP_TOKEN 和 SUMSUB_SECRET_KEY 以启用真实KYC流程');
    } else {
      const baseUrl = this.configService.get<string>('SUMSUB_BASE_URL', 'https://api.sumsub.com');
      this.logger.log(`✅ KYC服务初始化完成 [mode=LIVE, baseUrl=${baseUrl}]`);
    }
  }

  isMockModeEnabled(): boolean {
    return this.mockMode;
  }

  // ============================================================
  // 核心业务方法
  // ============================================================

  /**
   * 开始 KYC 认证流程
   *
   * 流程:
   * 1. 查找或创建 KycRecord
   * 2. 调用 SumsubClient.createAccessToken() 获取 SDK Token
   * 3. 返回 accessToken 给前端 (前端用此 token 初始化 Sumsub WebSDK)
   */
  async startKycApplication(
    userId: number,
    levelName?: string,
    didId?: number
  ): Promise<{
    kycRecordId: number;
    accessToken: string;
    applicantId: string;
    status: string;
  }> {
    this.logger.log(`[startKycApplication] userId=${userId}, level=${levelName}`);

    try {
      // 1. 检查是否已有进行中的申请
      const existingRecord = await this.prisma.kycRecord.findFirst({
        where: {
          userId,
          kycStatus: { in: [KYC_STATUS.PENDING, KYC_STATUS.REVIEWING] },
        },
        orderBy: { createdAt: 'desc' },
      });

      if (existingRecord) {
        // 已有进行中申请，直接返回新的 access token
        const tokenResp = await this.sumsubClient.createAccessToken(String(userId), levelName);
        return {
          kycRecordId: existingRecord.id,
          accessToken: tokenResp.token,
          applicantId: tokenResp.applicantId,
          status: existingRecord.kycStatus,
        };
      }

      // 2. 获取/创建 DID 身份
      let effectiveDidId = didId;
      if (!effectiveDidId) {
        const didIdentity = await this.prisma.didIdentity.findUnique({
          where: { userId },
        });
        if (didIdentity) effectiveDidId = didIdentity.id;
      }

      // 3. 创建新的 KYC 记录
      const kycRecord = await this.prisma.kycRecord.create({
        data: {
          userId,
          didId: effectiveDidId || null,
          provider: this.mockMode ? 'manual' : 'sumsub',
          kycStatus: KYC_STATUS.PENDING,
        },
      });

      // 4. 更新 User 表 KYC 状态
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          kycStatus: KYC_STATUS.PENDING,
          kycSubmittedAt: new Date(),
        },
      });

      // 同步更新 DID kycStatus
      if (effectiveDidId) {
        await this.prisma.didIdentity.update({
          where: { id: effectiveDidId },
          data: { kycStatus: 'pending' },
        });
      }

      // 5. 创建 Sumsub 访问令牌
      const tokenResp = await this.sumsubClient.createAccessToken(String(userId), levelName);

      // 6. 存储 applicantId 到记录 (便于后续查询)
      if (tokenResp.applicantId && !this.mockMode) {
        await this.prisma.kycRecord.update({
          where: { id: kycRecord.id },
          data: {
            resultHash: tokenResp.applicantId, // 复用字段存储 applicantId
            verificationResult: JSON.stringify({ applicantId: tokenResp.applicantId }),
          },
        });
      }

      this.logger.log(
        `[startKycApplication] 成功: userId=${userId}, recordId=${kycRecord.id}, applicantId=${tokenResp.applicantId}`
      );

      return {
        kycRecordId: kycRecord.id,
        accessToken: tokenResp.token,
        applicantId: tokenResp.applicantId,
        status: KYC_STATUS.PENDING,
      };
    } catch (error) {
      this.logger.error(
        `[startKycApplication] 失败: ${error instanceof Error ? error.message : error}`
      );
      throw error;
    }
  }

  /**
   * 处理 KYC 结果回调 (Webhook 触发 / 手动调用)
   *
   * - 更新 KycRecord 状态
   * - 同步 DidIdentity.kycStatus
   * - 通过 → 触发 SBT 铸造 + AML 筛查
   * - 拒绝 → 记录原因 + 通知用户
   */
  async handleKycCallback(
    userId: number,
    result: {
      reviewResult: ReviewResult;
      rejectionReason?: string;
      applicantId?: string;
    }
  ): Promise<{ success: boolean; newStatus: string }> {
    this.logger.log(`[handleKycCallback] userId=${userId}, result=${result.reviewResult}`);

    // 1. 查找最新的 KYC 记录
    const kycRecord = await this.prisma.kycRecord.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (!kycRecord) {
      throw new NotFoundException(`未找到用户 ${userId} 的 KYC 记录`);
    }

    let newStatus: string;

    switch (result.reviewResult) {
      case ReviewResult.GREEN:
        newStatus = KYC_STATUS.APPROVED;
        break;

      case ReviewResult.RED:
        newStatus = KYC_STATUS.REJECTED;
        break;

      case ReviewResult.YELLOW:
        newStatus = KYC_STATUS.REVIEWING;
        break;

      default:
        throw new BadRequestException(`未知审核结果: ${result.reviewResult}`);
    }

    // 2. 更新 KYC 记录
    const updateData: any = {
      kycStatus: newStatus,
      reviewedAt: new Date(),
    };

    if (newStatus === KYC_STATUS.REJECTED && result.rejectionReason) {
      updateData.rejectionReason = result.rejectionReason;
    }

    if (newStatus === KYC_STATUS.APPROVED) {
      updateData.reviewedBy = 0; // 系统自动审核标记
    }

    await this.prisma.kycRecord.update({
      where: { id: kycRecord.id },
      data: updateData,
    });

    // 3. 同步 User 表
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        kycStatus: newStatus,
        ...(newStatus === KYC_STATUS.APPROVED && { kycVerifiedAt: new Date() }),
      },
    });

    // 4. 同步 DidIdentity
    if (kycRecord.didId) {
      await this.prisma.didIdentity.update({
        where: { id: kycRecord.didId },
        data: {
          kycStatus: newStatus === KYC_STATUS.APPROVED ? 'verified' : newStatus,
          ...(newStatus === KYC_STATUS.APPROVED && {
            status: 'active',
            activatedAt: new Date(),
          }),
        },
      });
    }

    // 5. 通过后触发后续流程
    if (newStatus === KYC_STATUS.APPROVED) {
      await this.onKycApproved(userId, kycRecord);
    }

    return { success: true, newStatus };
  }

  /**
   * KYC 通过后的后续处理链
   */
  private async onKycApproved(userId: number, kycRecord: any): Promise<void> {
    this.logger.log(`[onKycApproved] userId=${userId}, 触发后续处理`);

    try {
      // 并行执行: AML 筛查 + 风险评分
      const [amlResult, riskResult] = await Promise.all([
        this.amlScreening.screenUser(userId).catch((err) => {
          this.logger.warn(`[onKycApproved] AML筛查失败(不阻断): ${err.message}`);
          return null;
        }),
        this.riskCalculator.calculateUserRisk(userId).catch((err) => {
          this.logger.warn(`[onKycApproved] 风险评估失败(不阻断): ${err.message}`);
          return null;
        }),
      ]);

      // 触发 SBT 铸造事件
      this.eventEmitter.emit('sbt.mint.triggered', {
        userId,
        didId: kycRecord.didId,
        credentialType: 'KYC_VERIFIED',
      });

      this.logger.log(
        `[onKycApproved] 后续处理完成: aml=${amlResult?.overallRiskLevel}, risk=${riskResult?.riskLevel}`
      );
    } catch (error) {
      this.logger.error(
        `[onKycApproved] 后续处理异常: ${error instanceof Error ? error.message : error}`
      );
      // 不抛出，KYC 通过本身已成功
    }
  }

  /**
   * 查询当前 KYC 状态
   */
  async getKycStatus(userId: number): Promise<{
    kycStatus: string;
    provider: string | null;
    submittedAt: Date | null;
    verifiedAt: Date | null;
    rejectionReason: string | null;
    riskLevel: string | null;
  }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        kycStatus: true,
        kycSubmittedAt: true,
        kycVerifiedAt: true,
      },
    });

    if (!user) throw new NotFoundException('用户不存在');

    const kycRecord = await this.prisma.kycRecord.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        provider: true,
        rejectionReason: true,
        createdAt: true,
      },
    });

    // 获取风险等级
    const riskAssessment = await this.prisma.userRiskAssessment.findUnique({
      where: { userId },
      select: { riskLevel: true },
    });

    return {
      kycStatus: user.kycStatus || KYC_STATUS.UNVERIFIED,
      provider: kycRecord?.provider || null,
      submittedAt: user.kycSubmittedAt,
      verifiedAt: user.kycVerifiedAt,
      rejectionReason: kycRecord?.rejectionReason || null,
      riskLevel: riskAssessment?.riskLevel || null,
    };
  }

  /**
   * KYC 历史记录
   */
  async getKycHistory(userId: number): Promise<any[]> {
    return this.prisma.kycRecord.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      select: {
        id: true,
        provider: true,
        kycStatus: true,
        rejectionReason: true,
        reviewedAt: true,
        createdAt: true,
      },
    });
  }

  /**
   * 管理员人工审核
   */
  async adminReviewKyc(
    kycRecordId: number,
    action: 'approve' | 'reject',
    reviewerId: number,
    reason?: string
  ): Promise<{ success: boolean; status: string }> {
    const record = await this.prisma.kycRecord.findUnique({
      where: { id: kycRecordId },
    });

    if (!record) throw new NotFoundException('KYC_RECORD_NOT_FOUND');

    const newStatus = action === 'approve' ? KYC_STATUS.APPROVED : KYC_STATUS.REJECTED;

    await this.prisma.kycRecord.update({
      where: { id: kycRecordId },
      data: {
        kycStatus: newStatus,
        reviewedBy: reviewerId,
        reviewedAt: new Date(),
        ...(action === 'reject' && reason && { rejectionReason: reason }),
      },
    });

    // 同步 User 和 DidIdentity
    await this.prisma.user.update({
      where: { id: record.userId },
      data: {
        kycStatus: newStatus,
        ...(action === 'approve' && { kycVerifiedAt: new Date() }),
      },
    });

    if (record.didId) {
      await this.prisma.didIdentity.update({
        where: { id: record.didId },
        data: {
          kycStatus: action === 'approve' ? 'verified' : 'rejected',
          ...(action === 'approve' && { status: 'active', activatedAt: new Date() }),
        },
      });
    }

    // 审核通过触发 SBT 铸造
    if (action === 'approve') {
      this.eventEmitter.emit('sbt.mint.triggered', {
        userId: record.userId,
        didId: record.didId,
        credentialType: 'KYC_VERIFIED',
      });
    }

    return { success: true, status: newStatus };
  }

  /**
   * 重新申请 KYC
   */
  async reapplyKyc(userId: number): Promise<{
    kycRecordId: number;
    accessToken: string;
    message: string;
  }> {
    // 检查是否有被拒绝的记录
    const lastRecord = await this.prisma.kycRecord.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (
      lastRecord?.kycStatus === KYC_STATUS.PENDING ||
      lastRecord?.kycStatus === KYC_STATUS.REVIEWING
    ) {
      throw new BadRequestException('已有进行中的 KYC 申请，请勿重复提交');
    }

    // 标记旧记录为 expired
    if (lastRecord) {
      await this.prisma.kycRecord.update({
        where: { id: lastRecord.id },
        data: { kycStatus: KYC_STATUS.EXPIRED },
      });
    }

    // 开始新流程
    const result = await this.startKycApplication(userId);

    return {
      ...result,
      message: '重新申请已提交，请完成身份验证',
    };
  }

  /**
   * 辅助上传证件 (服务端代理上传)
   */
  async uploadKycDocument(
    userId: number,
    fileBuffer: Buffer,
    docType: string,
    fileName: string
  ): Promise<{ imageId: string }> {
    const kycRecord = await this.prisma.kycRecord.findFirst({
      where: { userId, kycStatus: KYC_STATUS.PENDING },
      orderBy: { createdAt: 'desc' },
    });

    if (!kycRecord) {
      throw new BadRequestException('没有进行中的 KYC 申请');
    }

    const applicantId = kycRecord.resultHash; // 存储的 applicantId

    if (!applicantId || this.mockMode) {
      this.logger.log(`[uploadKycDocument] Mock模式: userId=${userId}`);
      return { imageId: `mock_doc_${Date.now()}` };
    }

    // Base64 编码文件内容
    const base64Content = fileBuffer.toString('base64');

    const result = await this.sumsubClient.addDocument(applicantId, {
      metadata: { idDocType: docType },
      content: base64Content,
    });

    return result;
  }

  /**
   * KYC 统计数据 (管理员面板)
   */
  async getKycStats(): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    reviewing: number;
  }> {
    const [total, pending, approved, rejected, reviewing] = await Promise.all([
      this.prisma.kycRecord.count(),
      this.prisma.kycRecord.count({ where: { kycStatus: KYC_STATUS.PENDING } }),
      this.prisma.kycRecord.count({ where: { kycStatus: KYC_STATUS.APPROVED } }),
      this.prisma.kycRecord.count({ where: { kycStatus: KYC_STATUS.REJECTED } }),
      this.prisma.kycRecord.count({ where: { kycStatus: KYC_STATUS.REVIEWING } }),
    ]);

    return { total, pending, approved, rejected, reviewing };
  }

  async getAdminKycStats(): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    reviewing: number;
    todayNew: number;
    isMockMode: boolean;
  }> {
    const base = await this.getKycStats();
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayNew = await this.prisma.kycRecord.count({
      where: { createdAt: { gte: startOfToday } },
    });

    return {
      ...base,
      todayNew,
      isMockMode: this.mockMode,
    };
  }

  async getAdminKycRecords(params: {
    bucket: 'pending' | 'history' | 'all';
    page: number;
    pageSize: number;
    search?: string;
  }): Promise<{ data: any[]; total: number; page: number; pageSize: number }> {
    const { bucket, page, pageSize, search } = params;
    const pendingStatuses = [KYC_STATUS.PENDING, KYC_STATUS.REVIEWING];
    const historyStatuses = [KYC_STATUS.APPROVED, KYC_STATUS.REJECTED];

    const where: any = {};
    if (bucket === 'pending') where.kycStatus = { in: pendingStatuses };
    if (bucket === 'history') where.kycStatus = { in: historyStatuses };
    if (search) {
      where.OR = [
        { user: { name: { contains: search } } },
        { rejectionReason: { contains: search } },
        { provider: { contains: search } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.kycRecord.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          user: {
            select: { name: true, email: true, phone: true },
          },
        },
      }),
      this.prisma.kycRecord.count({ where }),
    ]);

    const data = rows.map((record) => ({
      id: record.id,
      userId: record.userId,
      userName: record.user?.name || `用户 #${record.userId}`,
      idType: record.documentType || '护照',
      idNumber: record.documentNoEncrypted ? '已加密' : '-',
      submittedAt: record.createdAt,
      status: record.kycStatus,
      riskScore: null,
      reviewerName: record.reviewedBy ? `审核员 #${record.reviewedBy}` : null,
      reviewLevel: record.provider,
      rejectReason: record.rejectionReason,
      reviewedAt: record.reviewedAt,
      idFrontUrl: null,
      idBackUrl: null,
      selfieUrl: null,
      boInfo: [],
      boConfirmed: false,
    }));

    return { data, total, page, pageSize };
  }

  /**
   * Mock 模式人工审核 (开发/测试用)
   */
  async mockKycReview(
    userId: number,
    action: 'approve' | 'reject',
    reason?: string
  ): Promise<{ success: boolean; status: string }> {
    if (!this.mockMode) {
      throw new BadRequestException('仅 Mock 模式可用此接口');
    }

    const kycRecord = await this.prisma.kycRecord.findFirst({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });

    if (!kycRecord) {
      throw new NotFoundException('未找到 KYC 记录');
    }

    return this.adminReviewKyc(kycRecord.id, action, 0, reason || `Mock ${action}`);
  }

  /**
   * 获取 Sumsub Access Token (给前端 WebSDK 使用)
   */
  async getAccessToken(userId: number, levelName?: string): Promise<AccessTokenResponse> {
    return this.sumsubClient.createAccessToken(String(userId), levelName);
  }
}
