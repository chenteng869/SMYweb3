import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../../common/prisma.service';
import {
  KycProvider,
  KycApplicantInput,
  KycApplicantResult,
  KycWebhookResult,
} from './kyc-provider.interface';

/**
 * Manual KYC 提供者（默认）
 *
 * 在数据库 kyc_records 表中创建和管理 KYC 记录。
 * 这是当前系统的实际工作方式 — 人工审核流程。
 * 不依赖任何第三方 KYC 服务商。
 */
@Injectable()
export class ManualKycProvider implements KycProvider {
  readonly name = 'manual';
  private readonly logger = new Logger(ManualKycProvider.name);

  constructor(private prisma: PrismaService) {
    this.logger.log('[ManualKycProvider] 初始化完成 — 使用数据库人工审核模式');
  }

  /**
   * 创建 KYC 申请（在 DB 中创建 pending 记录）
   */
  async createApplicant(input: KycApplicantInput): Promise<KycApplicantResult> {
    this.logger.log(
      `[ManualKyc] createApplicant() | userId=${input.userId} | name=${input.name} | country=${input.country}`
    );

    const record = await this.prisma.kycRecord.create({
      data: {
        userId: Number(input.userId),
        provider: 'manual',
        kycStatus: 'pending',
        verificationResult: JSON.stringify({
          name: input.name,
          country: input.country,
          idType: input.idType,
          dob: input.dob,
        }),
      },
    });

    this.logger.log(`[ManualKyc] KYC 记录已创建 | recordId=${record.id} | status=pending`);

    return {
      applicantId: String(record.id),
      status: 'PENDING',
    };
  }

  /**
   * 解析人工审核结果（手动审核回调数据格式）
   */
  parseWebhook(body: unknown): KycWebhookResult {
    const data = body as Record<string, any>;

    const status = data?.action === 'approve' ? ('APPROVED' as const) : ('REJECTED' as const);

    return {
      applicantId: String(data?.recordId || data?.applicantId || ''),
      status,
      reason: data?.reason || undefined,
      score: data?.score ?? undefined,
    };
  }

  /**
   * 查询申请人状态（从 DB 查询）
   */
  async getApplicantStatus(applicantId: string): Promise<KycApplicantResult> {
    const record = await this.prisma.kycRecord.findUnique({
      where: { id: Number(applicantId) },
    });

    if (!record) {
      throw new Error(`KYC 记录不存在: ${applicantId}`);
    }

    return {
      applicantId,
      status: this.mapDbStatus(record.kycStatus),
    };
  }

  /**
   * 健康检查（检查 DB 连接）
   */
  async healthCheck(): Promise<boolean> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return true;
    } catch {
      return false;
    }
  }

  // ==================== 私有方法 ====================

  /**
   * 映射数据库状态到接口状态
   */
  private mapDbStatus(dbStatus: string): 'PENDING' | 'APPROVED' | 'REJECTED' {
    switch (dbStatus) {
      case 'approved':
        return 'APPROVED';
      case 'rejected':
        return 'REJECTED';
      case 'pending':
      case 'reviewing':
      default:
        return 'PENDING';
    }
  }
}
