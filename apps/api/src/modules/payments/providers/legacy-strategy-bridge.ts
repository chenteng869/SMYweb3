/**
 * 旧版策略适配器桥接层
 *
 * 背景：5 个真实支付渠道适配器（strategies/*.strategy.ts）实现的是较早版本的
 * IPaymentProvider 接口（interfaces/payment-provider.interface.ts），而当前实际生效的
 * PaymentService/PaymentProviderFactory 用的是另一套更新的 PaymentProvider 接口
 * （providers/payment-provider.interface.ts）。两套接口方法名、参数形状都不一样，
 * 导致 5 个真实适配器虽然代码写好了、也在 StrategyFactory 里正确注册了，却从未被接入
 * PaymentProviderFactory —— 无论怎么配置 Stripe/TronGrid 密钥，PaymentService 实际调用的
 * 永远只有 MockPaymentProvider。
 *
 * 这个类不重写任何支付逻辑，只做接口形状转换，把已经写好的真实适配器接进实际生效的链路。
 */

import { Logger } from '@nestjs/common';
import {
  PaymentProvider,
  PaymentOrderInput,
  PaymentOrderResult,
  WebhookEvent,
  RefundResult,
  QueryOrderResult,
} from './payment-provider.interface';
import {
  IPaymentProvider,
  PaymentOrder,
  PaymentStatus,
} from '../interfaces/payment-provider.interface';

/** 旧版 PaymentStatus 枚举 → 新版 PaymentOrder.status 字符串 */
function mapStatus(status: PaymentStatus): string {
  switch (status) {
    case PaymentStatus.COMPLETED:
      return 'PAID';
    case PaymentStatus.REFUNDED:
      return 'REFUNDED';
    case PaymentStatus.FAILED:
      return 'FAILED';
    case PaymentStatus.EXPIRED:
      return 'EXPIRED';
    case PaymentStatus.PROCESSING:
      return 'PROCESSING';
    case PaymentStatus.PENDING:
    default:
      return 'PENDING';
  }
}

export class LegacyStrategyBridge implements PaymentProvider {
  private readonly logger = new Logger(`LegacyStrategyBridge:${this.name}`);

  constructor(
    /** 真实的旧版策略适配器实例（StripeAdapter/UsdtTrc20Adapter 等） */
    private readonly inner: IPaymentProvider,
    /** 在 PaymentProviderFactory 里注册用的名字，如 'stripe'/'usdt'/'pix'/'grabpay'/'wire' */
    readonly name: string,
    /**
     * Webhook 签名所在的 HTTP 头名（小写）。电汇（wire）没有 webhook 机制（人工审核到账），
     * 传 undefined 表示跳过签名校验。
     */
    private readonly signatureHeader?: string
  ) {}

  async createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult> {
    const order: PaymentOrder = {
      userId: input.userId ?? 0,
      orderNo: input.orderNo,
      amount: Number(input.amount),
      currency: input.currency,
      description: input.subject,
      returnUrl: input.returnUrl,
      metadata: input.metadata,
    };

    const result = await this.inner.createPayment(order);

    if (!result.success) {
      throw new Error(result.errorMessage || `[${this.name}] 创建支付失败`);
    }

    return {
      providerOrderId: result.paymentId,
      paymentUrl: result.redirectUrl || result.authorizeUrl,
      qrCode: result.qrCodeContent,
      metadata: {
        status: result.status,
        qrCodeImageUrl: result.qrCodeImageUrl,
        wireInstructions: result.wireInstructions,
        expiresAt: result.expiresAt,
      },
    };
  }

  verifyWebhook(headers: Record<string, string>, body: unknown): boolean {
    if (!this.signatureHeader) return true; // 该渠道无 webhook 签名机制

    const signature = headers[this.signatureHeader] ?? headers[this.signatureHeader.toLowerCase()];
    if (!signature) {
      this.logger.warn(`Webhook 缺少签名头 [${this.signatureHeader}]`);
      return false;
    }
    return this.inner.validateWebhookSignature(body, signature);
  }

  /**
   * 尽力而为的同步解析：直接从原始 payload 里摘取常见字段。
   * 注意：PaymentService.handleWebhook 目前并不调用这个方法（它直接读 DTO 里的
   * orderNo/transactionId），保留此实现只是为了满足 PaymentProvider 接口约束，
   * 不在当前 webhook 处理主链路上。
   */
  parseWebhook(body: unknown): WebhookEvent {
    const b = (body ?? {}) as Record<string, any>;
    return {
      orderNo: b.orderNo || b.metadata?.orderNo || b.data?.object?.metadata?.orderNo || '',
      providerOrderId: b.paymentId || b.id || b.data?.object?.id || '',
      status: 'PAID',
      rawPayload: b,
    };
  }

  async refund(providerOrderId: string, reason?: string): Promise<RefundResult> {
    const result = await this.inner.refund(providerOrderId, undefined, reason);
    return { success: result.success, refundId: result.refundId };
  }

  async queryOrder(providerOrderId: string): Promise<QueryOrderResult> {
    const status = await this.inner.queryStatus(providerOrderId);
    return { status: mapStatus(status) };
  }
}
