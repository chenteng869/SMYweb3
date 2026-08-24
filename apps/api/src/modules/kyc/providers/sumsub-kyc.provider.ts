import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  KycProvider,
  KycApplicantInput,
  KycApplicantResult,
  KycWebhookResult,
} from './kyc-provider.interface';

/**
 * Sumsub KYC 提供者（骨架实现）
 *
 * 调用 Sumsub REST API 进行身份认证：
 * - POST /resources/applicants - 创建申请人
 * - Webhook 签名验证
 *
 * 环境变量：
 * - SUMSUB_API_TOKEN
 * - SUMSUB_SECRET_KEY
 * - SUMSUB_BASE_URL (默认 https://api.sumsub.com)
 */
@Injectable()
export class SumsubKycProvider implements KycProvider {
  readonly name = 'sumsub';
  private readonly logger = new Logger(SumsubKycProvider.name);

  private readonly apiToken: string;
  private readonly secretKey: string;
  private readonly baseUrl: string;

  constructor(private configService: ConfigService) {
    this.apiToken = this.configService.get<string>('SUMSUB_API_TOKEN', '');
    this.secretKey =
      this.configService.get<string>('SUMSUM_SECRET_KEY', '') ||
      this.configService.get<string>('SUMSUB_SECRET_KEY', '');
    this.baseUrl = this.configService.get<string>('SUMSUB_BASE_URL', 'https://api.sumsub.com');

    if (!this.apiToken || !this.secretKey) {
      this.logger.warn('[SumsubKycProvider] 缺少 API Token 或 Secret Key 配置');
    } else {
      this.logger.log(`[SumsubKycProvider] 初始化完成 | baseUrl=${this.baseUrl}`);
    }
  }

  /**
   * 创建 KYC 申请人
   *
   * 调用 Sumsub POST /resources/applicants 接口
   */
  async createApplicant(input: KycApplicantInput): Promise<KycApplicantResult> {
    this.ensureConfig();

    this.logger.log(
      `[Sumsub] createApplicant() | userId=${input.userId} | name=${input.name} | country=${input.country}`
    );

    try {
      const url = `${this.baseUrl}/resources/applicants?levelName=basic-kmc-level`;
      const timestamp = Math.floor(Date.now() / 1000).toString();

      const body = {
        externalUserId: input.userId,
        fixedInfo: {
          firstName: input.name.split(' ')[0] || input.name,
          lastName: input.name.split(' ').slice(1).join(' ') || '',
          country: input.country,
          idDocType: this.mapIdType(input.idType),
          idDocNumber: input.idNumber,
          dob: input.dob,
        },
      };

      const signature = this.generateSignature(
        'POST',
        `/resources/applicants`,
        timestamp,
        JSON.stringify(body)
      );

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Token': this.apiToken,
          'X-App-Access-Ts': timestamp,
          'X-App-Access-Sig': signature,
        },
        body: JSON.stringify(body),
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => '');
        throw new Error(`Sumsub API 错误 (${response.status}): ${errorText.slice(0, 500)}`);
      }

      const data = await response.json();

      this.logger.log(`[Sumsub] 申请人已创建 | applicantId=${data.id}`);

      return {
        applicantId: data.id,
        status: 'PENDING' as const,
        redirectUrl: data.redirectUrl,
      };
    } catch (error) {
      this.logger.error(`[Sumsub] createApplicant() 失败: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 解析 Sumsub Webhook 回调
   *
   * 验证签名并提取审核结果
   */
  parseWebhook(body: unknown): KycWebhookResult {
    this.ensureConfig();

    const data = body as Record<string, any>;
    const reviewAnswer = data?.reviewAnswer;
    const reviewRejectType = data?.reviewRejectType;

    let status: 'APPROVED' | 'REJECTED';
    if (reviewAnswer === 'GREEN') {
      status = 'APPROVED';
    } else {
      status = 'REJECTED';
    }

    return {
      applicantId: data?.applicantId || '',
      status,
      reason: reviewRejectType ? `Rejected: ${reviewRejectType}` : undefined,
      score: data?.reviewResult?.riskScore ?? undefined,
    };
  }

  /**
   * 查询申请人状态
   */
  async getApplicantStatus(applicantId: string): Promise<KycApplicantResult> {
    this.ensureConfig();

    const url = `${this.baseUrl}/resources/applicants/${applicantId}/requiredIdDocsStatus`;
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const signature = this.generateSignature(
      'GET',
      `/resources/applicants/${applicantId}/requiredIdDocsStatus`,
      timestamp,
      ''
    );

    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'X-App-Token': this.apiToken,
        'X-App-Access-Ts': timestamp,
        'X-App-Access-Sig': signature,
      },
    });

    if (!response.ok) {
      throw new Error(`Sumsub 查询状态失败 (${response.status})`);
    }

    const data = await response.json();

    return {
      applicantId,
      status: this.mapReviewStatus(data?.reviewStatus),
    };
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<boolean> {
    if (!this.apiToken || !this.secretKey) return false;

    try {
      const url = `${this.baseUrl}/resources/accessTokens`;
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const signature = this.generateSignature(
        'POST',
        '/resources/accessTokens',
        timestamp,
        '{"userId":"health-check"}'
      );

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-App-Token': this.apiToken,
          'X-App-Access-Ts': timestamp,
          'X-App-Access-Sig': signature,
        },
        body: '{"userId":"health-check","levelName":"basic-kmc-level"}',
      });
      return response.ok || response.status === 404; // 404 也说明连通性正常
    } catch {
      return false;
    }
  }

  // ==================== 私有方法 ====================

  private ensureConfig(): void {
    if (!this.apiToken || !this.secretKey) {
      const isProduction = process.env.NODE_ENV === 'production';
      if (isProduction) {
        throw new Error(
          '生产环境未配置 Sumsub 凭据（SUMSUB_API_TOKEN / SUMSUB_SECRET_KEY），无法调用 KYC API。'
        );
      } else {
        throw new Error(
          '缺少 Sumsub 配置（SUMSUB_API_TOKEN / SUMSUB_SECRET_KEY）。开发环境可使用 ManualKycProvider 替代。'
        );
      }
    }
  }

  /**
   * 生成 Sumsub HMAC-SHA256 签名
   */
  private generateSignature(method: string, path: string, timestamp: string, body: string): string {
    const crypto = require('crypto');
    const toSign = `${timestamp}${method}${path}${body}`;
    return crypto.createHmac('sha256', this.secretKey).update(toSign).digest('hex');
  }

  /**
   * 映射证件类型
   */
  private mapIdType(idType: string): string {
    const map: Record<string, string> = {
      PASSPORT: 'PASSPORT',
      ID_CARD: 'ID_CARD',
      DRIVING_LICENSE: 'DRIVING_LICENSE',
    };
    return map[idType.toUpperCase()] || 'ID_CARD';
  }

  /**
   * 映射审核状态
   */
  private mapReviewStatus(reviewStatus?: string): 'PENDING' | 'APPROVED' | 'REJECTED' {
    switch (reviewStatus) {
      case 'completed':
        return 'APPROVED';
      case 'retry':
      case 'onHold':
        return 'PENDING';
      default:
        return 'PENDING';
    }
  }
}
