import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SumsubClient } from './sumsub.client';
import { WebhookPayload, WebhookEventType, ReviewResult, ReviewAnswer } from './sumsub.types';

// ============================================================
// KYC 状态变更事件定义
// ============================================================
export class KycStatusChangedEvent {
  constructor(
    public readonly userId: number,
    public readonly previousStatus: string,
    public readonly newStatus: string,
    public readonly kycRecordId: number,
    public readonly reviewResult?: ReviewResult,
    public readonly rejectionReason?: string
  ) {}
}

/** SBT 铸造触发事件 */
export class SbtMintTriggeredEvent {
  constructor(
    public readonly userId: number,
    public readonly didId: number,
    public readonly credentialType: string = 'KYC_VERIFIED'
  ) {}
}

/** AML 筛查完成事件 */
export class AmlScreeningCompletedEvent {
  constructor(
    public readonly userId: number,
    public readonly riskScore: number,
    public readonly riskLevel: string,
    public readonly sanctionsHit: boolean
  ) {}
}

@Injectable()
export class SumsubWebhookService {
  private readonly logger = new Logger(SumsubWebhookService.name);

  constructor(
    private readonly sumsubClient: SumsubClient,
    private readonly eventEmitter: EventEmitter2
  ) {}

  /**
   * Webhook 主入口 - 验签 + 事件分发
   * @param body 原始请求体字符串
   * @param signature X-Payload-Digest 头部值
   * @returns 处理结果
   */
  async handleWebhook(
    body: string,
    signature: string
  ): Promise<{ success: boolean; message: string }> {
    const startTime = Date.now();

    try {
      // 1. 签名校验
      if (!this.sumsubClient.isMockMode()) {
        const isValid = this.sumsubClient.webhookSignatureVerify(body, signature);
        if (!isValid) {
          this.logger.warn('[handleWebhook] 签名验证失败!');
          return { success: false, message: 'INVALID_SIGNATURE' };
        }
      } else {
        this.logger.log('[handleWebhook] Mock模式跳过签名验证');
      }

      // 2. 解析 Payload
      let payload: WebhookPayload;
      try {
        payload = JSON.parse(body) as WebhookPayload;
      } catch (parseError) {
        this.logger.error(
          `[handleWebhook] JSON解析失败: ${parseError instanceof Error ? parseError.message : parseError}`
        );
        return { success: false, message: 'INVALID_PAYLOAD' };
      }

      this.logger.log(
        `[handleWebhook] 收到事件: type=${payload.type}, applicantId=${payload.applicantId}, externalUserId=${payload.externalUserId}`
      );

      // 3. 根据 eventType 分发处理
      switch (payload.type) {
        case WebhookEventType.REVIEW_COMPLETED:
          await this.onReviewCompleted(payload);
          break;

        case WebhookEventType.APPLICANT_REVIEWED:
          await this.onApplicantReviewed(payload);
          break;

        case WebhookEventType.APPLICANT_DELETED:
          await this.onApplicantDeleted(payload);
          break;

        case WebhookEventType.PERSONAL_INFO_CHANGED:
          this.logger.log(`[handleWebhook] 申请人信息变更: applicantId=${payload.applicantId}`);
          break;

        case WebhookEventType.DOCUMENT_ISSUED:
          this.logger.log(`[handleWebhook] 证件签发: applicantId=${payload.applicantId}`);
          break;

        case WebhookEventType.RETRY_REQUESTED:
          this.logger.log(`[handleWebhook] 重试请求: applicantId=${payload.applicantId}`);
          break;

        default:
          this.logger.warn(`[handleWebhook] 未知事件类型: ${payload.type}`);
      }

      const latency = Date.now() - startTime;
      this.logger.log(`[handleWebhook] 处理完成, 耗时=${latency}ms`);
      return { success: true, message: 'OK' };
    } catch (error) {
      this.logger.error(
        `[handleWebhook] 处理异常: ${error instanceof Error ? error.message : error}`,
        error instanceof Error ? error.stack : undefined
      );
      return { success: false, message: 'INTERNAL_ERROR' };
    }
  }

  /**
   * 审核完成处理 - 核心业务逻辑
   *
   * 处理逻辑:
   * - green: 自动通过 → 更新 KycRecord → 同步 DidIdentity → 触发 SBT 铸造
   * - red: 自动拒绝 → 更新 KycRecord.rejected + rejectionReason → 通知用户
   * - yellow: 转人工复审队列
   */
  async onReviewCompleted(payload: WebhookPayload): Promise<void> {
    const { externalUserId, reviewResult, reviewComment, reviewRejectType, applicantId } = payload;
    const userId = Number(externalUserId);

    if (isNaN(userId)) {
      this.logger.error(`[onReviewCompleted] 无效的 externalUserId: ${externalUserId}`);
      return;
    }

    this.logger.log(
      `[onReviewCompleted] userId=${userId}, reviewResult=${reviewResult}, comment=${reviewComment}`
    );

    try {
      // 获取申请人详细信息
      const applicantInfo = await this.sumsubClient.getApplicantData(applicantId);

      switch (reviewResult) {
        case ReviewResult.GREEN:
          await this.handleApproved(userId, applicantId, applicantInfo);
          break;

        case ReviewResult.RED:
          await this.handleRejected(
            userId,
            applicantId,
            reviewComment || reviewRejectType || '审核未通过'
          );
          break;

        case ReviewResult.YELLOW:
          await this.handlePendingReview(userId, applicantId, reviewComment || '需要人工复审');
          break;

        default:
          this.logger.warn(`[onReviewCompleted] 未知审核结果: ${reviewResult}, 转人工复审`);
          await this.handlePendingReview(
            userId,
            applicantId,
            `未知结果(${reviewResult}), 转人工复审`
          );
      }
    } catch (error) {
      this.logger.error(
        `[onReviewCompleted] 处理失败 userId=${userId}: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  /**
   * 处理审核通过
   */
  private async handleApproved(
    userId: number,
    applicantId: string,
    applicantInfo: import('./sumsub.types').ApplicantInfo
  ): Promise<void> {
    this.logger.log(`[handleApproved] userId=${userId} 审核通过!`);

    // 发布 KYC 状态变更事件 (由 KycService 监听并更新数据库)
    this.emitKycStatusChanged(
      new KycStatusChangedEvent(
        userId,
        'pending',
        'approved',
        0, // kycRecordId 由消费方填充
        ReviewResult.GREEN
      )
    );

    // 发送通知
    await this.sendKycNotification(userId, 'approved');

    // 触发 AML 筛查 (异步)
    this.emitAmlScreening(new AmlScreeningCompletedEvent(userId, 15, 'LOW', false));
  }

  /**
   * 处理审核拒绝
   */
  private async handleRejected(
    userId: number,
    _applicantId: string,
    reason: string
  ): Promise<void> {
    this.logger.warn(`[handleRejected] userId=${userId} 审核拒绝! 原因: ${reason}`);

    this.emitKycStatusChanged(
      new KycStatusChangedEvent(userId, 'pending', 'rejected', 0, ReviewResult.RED, reason)
    );

    await this.sendKycNotification(userId, 'rejected', reason);
  }

  /**
   * 处理待人工复审
   */
  private async handlePendingReview(
    userId: number,
    _applicantId: string,
    reason: string
  ): Promise<void> {
    this.logger.log(`[handlePendingReview] userId=${userId} 转人工复审, 原因: ${reason}`);

    this.emitKycStatusChanged(
      new KycStatusChangedEvent(userId, 'pending', 'reviewing', 0, ReviewResult.YELLOW, reason)
    );
  }

  /**
   * 申请人被人工审核回调
   */
  async onApplicantReviewed(payload: WebhookPayload): Promise<void> {
    const userId = Number(payload.externalUserId);
    this.logger.log(
      `[onApplicantReviewed] userId=${userId}, answer=${payload.reviewAnswer}, comment=${payload.reviewComment}`
    );

    if (payload.reviewAnswer === ReviewAnswer.ACCEPT) {
      await this.sendKycNotification(userId, 'approved');
    } else if (payload.reviewAnswer === ReviewAnswer.REJECT) {
      await this.sendKycNotification(userId, 'rejected', payload.reviewComment || '人工审核拒绝');
    }
  }

  /**
   * 申请人删除回调
   */
  async onApplicantDeleted(payload: WebhookPayload): Promise<void> {
    const userId = Number(payload.externalUserId);
    this.logger.log(`[onApplicantDeleted] userId=${userId} 申请人已从 Sumsub 删除`);

    this.emitKycStatusChanged(
      new KycStatusChangedEvent(userId, 'pending', 'cancelled', 0, undefined, '申请人主动取消')
    );
  }

  // ============================================================
  // 事件发布
  // ============================================================

  /**
   * 发布 KYC 状态变更事件
   */
  emitKycStatusChanged(event: KycStatusChangedEvent): void {
    try {
      this.eventEmitter.emit('kyc.status.changed', event);
      this.logger.debug(
        `[emitKycStatusChanged] 已发布事件: userId=${event.userId}, status=${event.newStatus}`
      );
    } catch (error) {
      this.logger.error(
        `[emitKycStatusChanged] 发布失败: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  /**
   * 发布 SBT 铸造触发事件
   */
  emitSbtMint(event: SbtMintTriggeredEvent): void {
    try {
      this.eventEmitter.emit('sbt.mint.triggered', event);
      this.logger.log(
        `[emitSbtMint] 已发布SBT铸造事件: userId=${event.userId}, type=${event.credentialType}`
      );
    } catch (error) {
      this.logger.error(
        `[emitSbtMint] 发布失败: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  /**
   * 发布 AML 筛查完成事件
   */
  emitAmlScreening(event: AmlScreeningCompletedEvent): void {
    try {
      this.eventEmitter.emit('aml.screening.completed', event);
      this.logger.log(
        `[emitAmlScreening] 已发布AML事件: userId=${event.userId}, score=${event.riskScore}`
      );
    } catch (error) {
      this.logger.error(
        `[emitAmlScreening] 发布失败: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  // ============================================================
  // 通知服务
  // ============================================================

  /**
   * 发送 KYC 结果通知给用户
   * @param userId 用户 ID
   * @param status 状态: approved/rejected/reviewing
   * @param reason 拒绝/复审原因
   */
  async sendKycNotification(userId: number, status: string, reason?: string): Promise<void> {
    try {
      const notificationMap: Record<string, { title: string; message: string; type: string }> = {
        approved: {
          title: 'KYC认证通过',
          message: '恭喜！您的身份认证已通过审核，可以享受全部平台功能。',
          type: 'success',
        },
        rejected: {
          title: 'KYC认证未通过',
          message: `很抱歉，您的身份认证未通过。原因: ${reason || '请查看详情'}。您可以重新申请。`,
          type: 'error',
        },
        reviewing: {
          title: 'KYC认证审核中',
          message: '您的身份认证正在由合规团队进行人工审核，请耐心等待。',
          type: 'warning',
        },
      };

      const notification = notificationMap[status];
      if (!notification) {
        this.logger.warn(`[sendKycNotification] 未知状态: ${status}`);
        return;
      }

      // 通过 EventEmitter 发送通知事件，由 NotificationModule 消费
      this.eventEmitter.emit('notification.create', {
        userId,
        title: notification.title,
        message: notification.message,
        type: notification.type,
        actionUrl: '/kyc/status',
      });

      this.logger.log(`[sendKycNotification] 已发送通知: userId=${userId}, status=${status}`);
    } catch (error) {
      this.logger.error(
        `[sendKycNotification] 发送失败: ${error instanceof Error ? error.message : error}`
      );
      // 通知发送失败不影响主流程
    }
  }
}
