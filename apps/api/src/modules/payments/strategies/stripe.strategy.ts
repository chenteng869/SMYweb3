/**
 * Stripe 支付策略适配器
 * 基于 Stripe 官方 SDK 实现 IPaymentProvider 接口
 * 支持 PaymentIntent + Checkout Session 两种模式
 * 支持货币: USD, EUR, BRL, SGD, CNY
 */

import { Injectable, Logger } from '@nestjs/common';
import Stripe from 'stripe';
import {
  IPaymentProvider,
  PaymentChannel,
  PaymentStatus,
  PaymentOrder,
  PaymentResult,
  RefundResult,
  WebhookResult,
  SUPPORTED_CURRENCIES,
} from '../interfaces/payment-provider.interface';
import { STRIPE_WEBHOOK_EVENTS } from '../interfaces/payment-events.interface';

/** Stripe 配置接口 */
interface StripeConfig {
  secretKey: string;
  webhookSecret: string;
  publishableKey?: string;
}

@Injectable()
export class StripeAdapter implements IPaymentProvider {
  readonly channel = PaymentChannel.STRIPE;

  private readonly logger = new Logger(StripeAdapter.name);
  private stripe: Stripe | null;
  private config: StripeConfig;

  /** 支持的最小金额（分） */
  private static readonly MIN_AMOUNT = 50; // $0.50
  /** 支持的最大金额（分） */
  private static readonly MAX_AMOUNT = 99999900; // $999,999.00
  /** Checkout Session 过期时间（分钟） */
  private static readonly SESSION_EXPIRY_MINUTES = 30;

  constructor() {
    this.config = {
      secretKey: process.env.STRIPE_SECRET_KEY || '',
      webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || '',
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY,
    };

    // 仅在有有效 Key 时初始化 Stripe 客户端
    if (this.config.secretKey && this.config.secretKey.startsWith('sk_')) {
      this.stripe = new Stripe(this.config.secretKey, {
        apiVersion: '2024-11-20.acacia' as any,
        typescript: true,
      });
    } else {
      this.stripe = null;
    }

    this.logger.log(`Stripe 适配器初始化完成 [mode: ${this.isMockMode() ? 'MOCK' : 'LIVE'}]`);
  }

  /**
   * 判断是否为 Mock 模式
   */
  isMockMode(): boolean {
    return process.env.PAYMENT_MODE === 'mock' || !this.config.secretKey.startsWith('sk_');
  }

  getSupportedCurrencies(): string[] {
    return SUPPORTED_CURRENCIES[PaymentChannel.STRIPE];
  }

  supportsCurrency(currency: string): boolean {
    return this.getSupportedCurrencies().includes(currency.toUpperCase());
  }

  getLogger(): Logger {
    return this.logger;
  }

  // ============================================================
  // 核心方法实现
  // ============================================================

  /**
   * 创建 Stripe 支付
   * 优先使用 Checkout Session（适合 Web 端），也可回退到 PaymentIntent
   */
  async createPayment(order: PaymentOrder): Promise<PaymentResult> {
    try {
      // Mock 模式或未配置时直接返回成功结果
      if (this.isMockMode() || !this.stripe) {
        return this.createMockPaymentResult(order);
      }

      // 货币校验
      if (!this.supportsCurrency(order.currency)) {
        throw new Error(`Stripe 不支持货币: ${order.currency}`);
      }

      // 金额校验（Stripe 使用最小货币单位，即分）
      const amountInSmallestUnit = Math.round(order.amount * 100);
      if (amountInSmallestUnit < StripeAdapter.MIN_AMOUNT) {
        throw new Error(`金额过小，最低 ${StripeAdapter.MIN_AMOUNT / 100} ${order.currency}`);
      }
      if (amountInSmallestUnit > StripeAdapter.MAX_AMOUNT) {
        throw new Error(`金额过大，最高 ${StripeAdapter.MAX_AMOUNT / 100} ${order.currency}`);
      }

      // 生成幂等键
      const idempotencyKey = `pay_${order.orderNo}_${Date.now()}`;

      // 构建客户参数
      const customerParams: Stripe.CustomerCreateParams = {};
      if (order.customerInfo?.email) customerParams.email = order.customerInfo.email;
      if (order.customerInfo?.name) customerParams.name = order.customerInfo.name;
      if (order.customerInfo?.phone) customerParams.phone = order.customerInfo.phone;

      let customerId: string | undefined;
      if (Object.keys(customerParams).length > 0) {
        const customer = await this.stripe.customers.create(customerParams, {
          idempotencyKey: `cust_${order.userId}_${Date.now()}`,
        });
        customerId = customer.id;
      }

      // 方式一: Checkout Session（推荐用于 Web 支付）
      const session = await this.stripe.checkout.sessions.create(
        {
          payment_method_types: this.getPaymentMethodTypes(
            order.currency
          ) as Stripe.Checkout.SessionCreateParams.PaymentMethodType[],
          mode: 'payment',
          customer: customerId,
          client_reference_id: order.orderNo,
          line_items: [
            {
              price_data: {
                currency: order.currency.toLowerCase(),
                product_data: {
                  name: order.description || `订单 ${order.orderNo}`,
                  metadata: { orderNo: order.orderNo },
                },
                unit_amount: amountInSmallestUnit,
              },
              quantity: 1,
            },
          ],
          success_url:
            order.returnUrl ||
            `${process.env.API_BASE_URL}/api/payments/success?session_id={CHECKOUT_SESSION_ID}`,
          cancel_url:
            order.cancelUrl ||
            `${process.env.API_BASE_URL}/api/payments/cancel?order_no=${order.orderNo}`,
          expires_at: Math.floor(Date.now() / 1000) + StripeAdapter.SESSION_EXPIRY_MINUTES * 60,
          metadata: {
            userId: String(order.userId),
            orderNo: order.orderNo,
            channel: PaymentChannel.STRIPE,
          },
          payment_intent_data: {
            metadata: {
              userId: String(order.userId),
              orderNo: order.orderNo,
              channel: PaymentChannel.STRIPE,
            },
          },
        },
        { idempotencyKey }
      );

      this.logger.log(
        `Stripe Checkout Session 已创建: session=${session.id}, paymentIntent=${session.payment_intent}, order=${order.orderNo}`
      );

      return {
        success: true,
        paymentId: (session.payment_intent as string) || session.id,
        orderNo: order.orderNo,
        status: PaymentStatus.PENDING,
        amount: order.amount,
        currency: order.currency.toUpperCase(),
        channel: PaymentChannel.STRIPE,
        redirectUrl: session.url ?? undefined,
        expiresAt: session.expires_at ? new Date(session.expires_at * 1000) : undefined,
        rawResponse: {
          sessionId: session.id,
          paymentIntentId: session.payment_intent,
          url: session.url,
        } as Record<string, unknown>,
      };
    } catch (error) {
      return this.handleStripeError(error, order.orderNo);
    }
  }

  /**
   * 发起退款
   * 支持全额退款和部分退款
   */
  async refund(paymentId: string, amount?: number, reason?: string): Promise<RefundResult> {
    try {
      if (this.isMockMode() || !this.stripe) {
        return {
          success: true,
          paymentId,
          refundId: `re_mock_${Date.now()}`,
          amount: amount ?? 0,
          currency: 'USD',
          status: 'succeeded',
          reason,
        };
      }

      // 获取原 PaymentIntent 信息以确定货币和金额
      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentId);

      const refundParams: Stripe.RefundCreateParams = {
        payment_intent: paymentId,
        reason: this.mapRefundReason(reason),
        metadata: { reason: reason || '' },
      };

      // 部分退款时指定金额
      if (amount && amount < paymentIntent.amount / 100) {
        refundParams.amount = Math.round(amount * 100);
      }

      const refund = await this.stripe.refunds.create(refundParams);

      this.logger.log(
        `Stripe 退款已创建: refund=${refund.id}, payment=${paymentId}, amount=${refund.amount}`
      );

      return {
        success: refund.status === 'succeeded',
        paymentId,
        refundId: refund.id,
        amount: refund.amount / 100,
        currency: (refund.currency as string).toUpperCase(),
        status: refund.status as RefundResult['status'],
        reason,
        rawResponse: refund as unknown as Record<string, unknown>,
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Stripe 退款失败: paymentId=${paymentId}, error=${errMsg}`,
        error instanceof Error ? error.stack : undefined
      );

      return {
        success: false,
        paymentId,
        refundId: '',
        amount: amount ?? 0,
        currency: 'USD',
        status: 'failed',
        errorMessage: errMsg,
      };
    }
  }

  /**
   * 查询支付状态
   * 通过 retrieve PaymentIntent 获取最新状态
   */
  async queryStatus(paymentId: string): Promise<PaymentStatus> {
    try {
      if (this.isMockMode() || !this.stripe) {
        return PaymentStatus.COMPLETED;
      }

      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentId);
      return this.mapStripeStatus(paymentIntent.status);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.warn(`查询 Stripe 支付状态失败: paymentId=${paymentId}, error=${errMsg}`);
      return PaymentStatus.FAILED;
    }
  }

  /**
   * 处理 Stripe Webhook 回调
   * 验证签名后分发到具体事件处理器
   */
  async handleWebhook(payload: unknown, signature?: string): Promise<WebhookResult> {
    try {
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);

      // 验证签名
      if (signature && !this.validateWebhookSignature(payload, signature)) {
        this.logger.warn('Stripe Webhook 签名验证失败');
        return {
          success: false,
          eventType: 'signature.invalid',
          paymentId: '',
          status: PaymentStatus.FAILED,
          errorMessage: 'Webhook 签名无效',
          shouldRetry: false,
        };
      }

      // 构造事件对象
      const event = this.constructWebhookEvent(payloadString, signature);
      if (!event) {
        return {
          success: false,
          eventType: 'parse.failed',
          paymentId: '',
          status: PaymentStatus.FAILED,
          errorMessage: '无法解析 Webhook 事件',
          shouldRetry: false,
        };
      }

      this.logger.log(`收到 Stripe Webhook: type=${event.type}, id=${event.id}`);

      // 分发处理
      return await this.dispatchWebhookEvent(event);
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `处理 Stripe Webhook 异常: ${errMsg}`,
        error instanceof Error ? error.stack : undefined
      );
      return {
        success: false,
        eventType: 'unknown',
        paymentId: '',
        status: PaymentStatus.FAILED,
        errorMessage: errMsg,
        shouldRetry: true,
      };
    }
  }

  /**
   * 验证 Stripe Webhook 签名
   */
  validateWebhookSignature(payload: unknown, signature: string): boolean {
    try {
      // 未配置 Stripe 时跳过签名验证（Mock 模式）
      if (!this.stripe) {
        this.logger.log('[MOCK] Stripe 未配置，跳过 Webhook 签名验证');
        return true;
      }
      const payloadString = typeof payload === 'string' ? payload : JSON.stringify(payload);
      this.stripe.webhooks.constructEvent(payloadString, signature, this.config.webhookSecret);
      return true;
    } catch (error) {
      this.logger.warn(
        `Stripe 签名验证不通过: ${error instanceof Error ? error.message : String(error)}`
      );
      return false;
    }
  }

  // ============================================================
  // 辅助方法
  // ============================================================

  /**
   * 构造 Stripe Webhook 事件对象（主要用于测试）
   */
  constructWebhookEvent(payload: string, signature?: string): Stripe.Event | null {
    try {
      if (!signature) {
        // 无签名时尝试直接解析（仅用于测试环境）
        const data = JSON.parse(payload) as Stripe.Event;
        return data;
      }
      // 未配置 Stripe 时返回 null
      if (!this.stripe) {
        this.logger.warn('[MOCK] Stripe 未配置，无法构造 Webhook 事件');
        return null;
      }
      return this.stripe.webhooks.constructEvent(payload, signature, this.config.webhookSecret);
    } catch (error) {
      this.logger.error(
        `构造 Webhook 事件失败: ${error instanceof Error ? error.message : String(error)}`
      );
      return null;
    }
  }

  /**
   * 分发 Webhook 事件到对应处理器
   */
  private async dispatchWebhookEvent(event: Stripe.Event): Promise<WebhookResult> {
    const eventType = event.type;
    let paymentId = '';
    let status = PaymentStatus.PROCESSING;

    switch (eventType) {
      case STRIPE_WEBHOOK_EVENTS.PAYMENT_INTENT_SUCCEEDED: {
        const intent = event.data.object as Stripe.PaymentIntent;
        paymentId = intent.id;
        status = PaymentStatus.COMPLETED;
        this.logger.log(`[Webhook] PaymentIntent 成功: ${intent.id}, amount=${intent.amount}`);
        break;
      }
      case STRIPE_WEBHOOK_EVENTS.PAYMENT_INTENT_PAYMENT_FAILED: {
        const intent = event.data.object as Stripe.PaymentIntent;
        paymentId = intent.id;
        status = PaymentStatus.FAILED;
        this.logger.warn(
          `[Webhook] PaymentIntent 失败: ${intent.id}, lastError=${intent.last_payment_error?.message}`
        );
        break;
      }
      case STRIPE_WEBHOOK_EVENTS.CHECKOUT_SESSION_COMPLETED: {
        const session = event.data.object as Stripe.Checkout.Session;
        paymentId = (session.payment_intent as string) || session.id;
        status = PaymentStatus.COMPLETED;
        this.logger.log(`[Webhook] Checkout Session 完成: ${session.id}`);
        break;
      }
      case STRIPE_WEBHOOK_EVENTS.CHECKOUT_SESSION_EXPIRED: {
        const session = event.data.object as Stripe.Checkout.Session;
        paymentId = (session.payment_intent as string) || session.id;
        status = PaymentStatus.EXPIRED;
        this.logger.log(`[Webhook] Checkout Session 过期: ${session.id}`);
        break;
      }
      case STRIPE_WEBHOOK_EVENTS.CHARGE_REFUNDED: {
        const charge = event.data.object as Stripe.Charge;
        paymentId = charge.payment_intent as string;
        status = PaymentStatus.REFUNDED;
        this.logger.log(`[Webhook] 退款完成: charge=${charge.id}, payment=${paymentId}`);
        break;
      }
      default:
        this.logger.log(`[Webhook] 未处理的事件类型: ${eventType}`);
        return {
          success: true,
          eventType,
          paymentId: '',
          status: PaymentStatus.PROCESSING,
          data: event.data.object as unknown as Record<string, unknown>,
        };
    }

    return {
      success: true,
      eventType,
      paymentId,
      status,
      data: event.data.object as unknown as Record<string, unknown>,
    };
  }

  /**
   * 根据货币获取支持的支付方式
   */
  private getPaymentMethodTypes(currency: string): string[] {
    const upperCurrency = currency.toUpperCase();
    switch (upperCurrency) {
      case 'CNY':
        return ['alipay', 'wechat_pay'];
      case 'BRL':
        return ['card'];
      case 'SGD':
      case 'MYR':
        return ['card', 'grabpay'];
      default:
        return ['card'];
    }
  }

  /**
   * 映射 Stripe 状态到统一状态
   */
  private mapStripeStatus(stripeStatus: string): PaymentStatus {
    switch (stripeStatus) {
      case 'succeeded':
        return PaymentStatus.COMPLETED;
      case 'processing':
        return PaymentStatus.PROCESSING;
      case 'requires_payment_method':
      case 'requires_confirmation':
      case 'requires_action':
        return PaymentStatus.PENDING;
      case 'canceled':
        return PaymentStatus.EXPIRED;
      default:
        return PaymentStatus.FAILED;
    }
  }

  /**
   * 映射退款原因
   */
  private mapRefundReason(reason?: string): Stripe.RefundCreateParams.Reason | undefined {
    if (!reason) return undefined;
    const lower = reason.toLowerCase();
    if (lower.includes('duplicate') || lower.includes('重复')) return 'duplicate';
    if (lower.includes('fraud') || lower.includes('欺诈')) return 'fraudulent';
    if (lower.includes('requested_by_customer') || lower.includes('客户'))
      return 'requested_by_customer';
    return undefined;
  }

  /**
   * 统一错误处理
   */
  private handleStripeError(error: unknown, orderNo: string): PaymentResult {
    const errMsg = error instanceof Error ? error.message : String(error);
    this.logger.error(
      `Stripe 创建支付失败: order=${orderNo}, error=${errMsg}`,
      error instanceof Error ? error.stack : undefined
    );

    let errorCode = 'STRIPE_UNKNOWN_ERROR';
    if (error instanceof Stripe.errors.StripeConnectionError) {
      errorCode = 'STRIPE_CONNECTION_ERROR';
    } else if (error instanceof Stripe.errors.StripeCardError) {
      errorCode = 'STRIPE_CARD_ERROR';
    } else if (error instanceof Stripe.errors.StripeRateLimitError) {
      errorCode = 'STRIPE_RATE_LIMIT_ERROR';
    } else if (error instanceof Stripe.errors.StripeAPIError) {
      errorCode = 'STRIPE_API_ERROR';
    } else if (error instanceof Stripe.errors.StripeAuthenticationError) {
      errorCode = 'STRIPE_AUTH_ERROR';
    } else if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      errorCode = 'STRIPE_INVALID_REQUEST';
    }

    return {
      success: false,
      paymentId: '',
      orderNo,
      status: PaymentStatus.FAILED,
      amount: 0,
      currency: 'USD',
      channel: PaymentChannel.STRIPE,
      errorMessage: errMsg,
      errorCode,
    };
  }

  /**
   * 创建 Mock 模式支付结果
   */
  private createMockPaymentResult(order: PaymentOrder): PaymentResult {
    const mockPaymentId = `pi_mock_${order.orderNo}_${Date.now()}`;
    this.logger.log(`[MOCK] 创建模拟 Stripe 支付: ${mockPaymentId}`);

    return {
      success: true,
      paymentId: mockPaymentId,
      orderNo: order.orderNo,
      status: PaymentStatus.COMPLETED,
      amount: order.amount,
      currency: order.currency.toUpperCase(),
      channel: PaymentChannel.STRIPE,
      redirectUrl: `${process.env.API_BASE_URL}/api/payments/mock-success?paymentId=${mockPaymentId}`,
      rawResponse: { mock: true },
    };
  }
}
