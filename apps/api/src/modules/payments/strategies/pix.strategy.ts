/**
 * Pix (巴西即时支付) 策略适配器
 * 基于 Asaas API 实现 IPaymentProvider 接口
 * 支持动态 QR Code (BR Code / Copia e Cola) 生成
 * 仅支持 BRL 货币
 */

import { Injectable, Logger } from '@nestjs/common';
import axios from 'axios';
import * as crypto from 'crypto';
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
import { PIX_WEBHOOK_EVENTS } from '../interfaces/payment-events.interface';

/** Asaas API 配置 */
interface PixConfig {
  apiKey: string;
  accessToken: string;
  /** sandbox | production */
  environment: string;
}

/** Asaas 支付响应 */
interface AsaasPaymentResponse {
  id: string;
  status: string;
  value: number;
  netValue: number;
  billingType: 'PIX';
  pixQrCodeId?: string;
  encodedImage?: string;
  payload?: string; // BR Code / Copia e Cola
  expirationDate?: string;
  dueDate?: string;
  customer?: string;
  dateCreated: string;
}

@Injectable()
export class PixAdapter implements IPaymentProvider {
  readonly channel = PaymentChannel.PIX;

  private readonly logger = new Logger(PixAdapter.name);
  private config: PixConfig;

  /** 最小金额 (BRL) */
  private static readonly MIN_AMOUNT = 1;
  /** 最大金额 (BRL) */
  private static readonly MAX_AMOUNT = 50000;
  /** QR Code 过期时间（秒） - Pix 标准为 86400（24小时），可缩短 */
  private static readonly QR_CODE_EXPIRY_SECONDS = 3600; // 1小时

  constructor() {
    this.config = {
      apiKey: process.env.PIX_ASAAS_API_KEY || '',
      accessToken: process.env.PIX_ASAAS_ACCESS_TOKEN || '',
      environment: process.env.PIX_ENVIRONMENT || 'sandbox',
    };

    const baseUrl = this.getBaseUrl();
    this.logger.log(
      `Pix 适配器初始化完成 [env=${this.config.environment}, url=${baseUrl}, mode=${this.isMockMode() ? 'MOCK' : 'LIVE'}]`
    );
  }

  isMockMode(): boolean {
    return process.env.PAYMENT_MODE === 'mock' || !this.config.apiKey;
  }

  getSupportedCurrencies(): string[] {
    return SUPPORTED_CURRENCIES[PaymentChannel.PIX];
  }

  supportsCurrency(currency: string): boolean {
    return currency.toUpperCase() === 'BRL';
  }

  getLogger(): Logger {
    return this.logger;
  }

  // ============================================================
  // 核心方法实现
  // ============================================================

  /**
   * 创建 Pix 即时支付
   * 通过 Asaas API 生成动态 Pix QR Code
   */
  async createPayment(order: PaymentOrder): Promise<PaymentResult> {
    try {
      if (this.isMockMode()) {
        return this.createMockPaymentResult(order);
      }

      if (!this.supportsCurrency(order.currency)) {
        throw new Error(`Pix 仅支持 BRL (巴西雷亚尔)，当前: ${order.currency}`);
      }

      if (order.amount < PixAdapter.MIN_AMOUNT) {
        throw new Error(`最低支付金额 R$ ${PixAdapter.MIN_AMOUNT}`);
      }
      if (order.amount > PixAdapter.MAX_AMOUNT) {
        throw new Error(`最大支付金额 R$ ${PixAdapter.MAX_AMOUNT}`);
      }

      const asaasPayment = await this.createAsaasPayment(order);
      const qrCodeData = await this.generatePixQrCode(asaasPayment.id);

      this.logger.log(
        `Pix 支付已创建: asaasId=${asaasPayment.id}, amount=R$${order.amount}, status=${asaasPayment.status}`
      );

      return {
        success: true,
        paymentId: asaasPayment.id,
        orderNo: order.orderNo,
        status: this.mapAsaasStatus(asaasPayment.status),
        amount: order.amount,
        currency: 'BRL',
        channel: PaymentChannel.PIX,
        qrCodeContent: qrCodeData.payload || '',
        qrCodeImageUrl: qrCodeData.encodedImage
          ? `data:image/png;base64,${qrCodeData.encodedImage}`
          : undefined,
        expiresAt: asaasPayment.expirationDate ? new Date(asaasPayment.expirationDate) : undefined,
        rawResponse: {
          asaasPaymentId: asaasPayment.id,
          payload: qrCodeData.payload,
          encodedImage: !!qrCodeData.encodedImage,
        } as Record<string, unknown>,
      };
    } catch (error) {
      return this.handleError(error, order.orderNo);
    }
  }

  /**
   * 发起退款
   * 通过 Asaas API 请求 Pix 退款
   */
  async refund(paymentId: string, amount?: number, reason?: string): Promise<RefundResult> {
    try {
      if (this.isMockMode()) {
        return {
          success: true,
          paymentId,
          refundId: `pix_ref_mock_${Date.now()}`,
          amount: amount ?? 0,
          currency: 'BRL',
          status: 'succeeded',
          reason,
        };
      }

      const refundData = {
        value: amount,
        description: reason || '客户申请退款',
      };

      const response = await this.asaasRequest('post', `/payments/${paymentId}/refund`, refundData);

      this.logger.log(`Pix 退款已发起: paymentId=${paymentId}, refundId=${(response as any).id}`);

      return {
        success: (response as any).status === 'CONFIRMED' || (response as any).status === 'PENDING',
        paymentId,
        refundId: (response as any).id,
        amount: (response as any).value || (amount ?? 0),
        currency: 'BRL',
        status: this.mapRefundStatus((response as any).status),
        reason,
        rawResponse: response as unknown as Record<string, unknown>,
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`Pix 退款失败: paymentId=${paymentId}, error=${errMsg}`);
      return {
        success: false,
        paymentId,
        refundId: '',
        amount: amount ?? 0,
        currency: 'BRL',
        status: 'failed',
        errorMessage: errMsg,
      };
    }
  }

  /**
   * 查询 Pix 支付状态
   */
  async queryStatus(paymentId: string): Promise<PaymentStatus> {
    try {
      if (this.isMockMode()) return PaymentStatus.COMPLETED;

      const response = await this.asaasRequest('get', `/payments/${paymentId}`);
      return this.mapAsaasStatus((response as any).status);
    } catch (error) {
      this.logger.warn(`查询 Pix 状态失败: paymentId=${paymentId}`);
      return PaymentStatus.FAILED;
    }
  }

  /**
   * 处理 Pix Webhook 回调
   * Asaas 会推送支付状态变更通知
   */
  async handleWebhook(payload: unknown, signature?: string): Promise<WebhookResult> {
    try {
      const data =
        typeof payload === 'string' ? JSON.parse(payload) : (payload as Record<string, unknown>);

      // 验证签名（如有配置）
      if (signature && !this.validateWebhookSignature(payload, signature)) {
        return {
          success: false,
          eventType: 'signature.invalid',
          paymentId: '',
          status: PaymentStatus.FAILED,
          errorMessage: 'Pix Webhook 签名无效',
        };
      }

      const eventType = data.event as string;
      const paymentId = (data.payment?.id || data.id) as string;
      const paymentStatus = data.payment?.status as string;

      this.logger.log(
        `[Pix Webhook] event=${eventType}, paymentId=${paymentId}, status=${paymentStatus}`
      );

      let mappedStatus = PaymentStatus.PROCESSING;

      switch (eventType) {
        case 'PAYMENT_CONFIRMED':
        case 'PAYMENT_RECEIVED':
          mappedStatus = PaymentStatus.COMPLETED;
          break;
        case 'PAYMENT_FAILED':
          mappedStatus = PaymentStatus.FAILED;
          break;
        case 'PAYMENT_OVERDUE':
        case 'PAYMENT_DELETED':
          mappedStatus = PaymentStatus.EXPIRED;
          break;
        case 'PAYMENT_CREATED':
          mappedStatus = PaymentStatus.PENDING;
          break;
        case 'PAYMENT_REFUNDED':
          mappedStatus = PaymentStatus.REFUNDED;
          break;
        default:
          this.logger.log(`[Pix Webhook] 未处理事件: ${eventType}`);
      }

      return {
        success: true,
        eventType,
        paymentId,
        status: mappedStatus,
        data: data as Record<string, unknown>,
      };
    } catch (error) {
      return {
        success: false,
        eventType: 'parse.error',
        paymentId: '',
        status: PaymentStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : String(error),
        shouldRetry: true,
      };
    }
  }

  /**
   * 验证 Pix Webhook 签名
   * Asaas 使用 Asaas-Access-Token 或 HMAC-SHA256 进行验证
   */
  validateWebhookSignature(payload: unknown, signature: string): boolean {
    if (!signature) {
      this.logger.warn('[validateWebhookSignature] 缺少签名参数');
      return false;
    }

    // 方式1: Asaas Access Token 直接比对
    if (this.config.accessToken && signature === this.config.accessToken) {
      return true;
    }

    // 方式2: HMAC-SHA256 签名验证（如配置了 PIX_WEBHOOK_SECRET）
    const webhookSecret = process.env.PIX_WEBHOOK_SECRET;
    if (webhookSecret) {
      try {
        const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
        const expectedSig = crypto
          .createHmac('sha256', webhookSecret)
          .update(payloadStr)
          .digest('hex');

        const isValid = expectedSig === signature;
        if (!isValid) {
          this.logger.warn(
            `[validateWebhookSignature] Pix签名不匹配! expected=${expectedSig.substring(0, 16)}..., got=${signature.substring(0, 16)}...`
          );
        }
        return isValid;
      } catch (error) {
        this.logger.error(
          `[validateWebhookSignature] 签名验证异常: ${error instanceof Error ? error.message : error}`
        );
        return false;
      }
    }

    // 无密钥配置时给出警告并做基本校验
    this.logger.warn(
      '[validateWebhookSignature] 未配置 PIX_WEBHOOK_SECRET，使用基础长度校验（生产环境必须配置）'
    );
    return signature.length >= 10;
  }

  // ============================================================
  // Pix 特有方法
  // ============================================================

  /**
   * 生成 Pix EMV QR Code (BR Code / Copia e Cola)
   * 返回 Base64 编码的二维码图片和 payload 文本
   */
  async generatePixQrCode(paymentsId: string): Promise<{ payload: string; encodedImage: string }> {
    try {
      const response = await this.asaasRequest('get', `/payments/${paymentsId}/pixQrCode`);

      return {
        payload: (response as any).payload || '',
        encodedImage: (response as any).encodedImage || '',
      };
    } catch (error) {
      this.logger.error(`生成 Pix QR Code 失败: paymentsId=${paymentsId}`);
      throw new Error(
        `生成 Pix QR Code 失败: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  }

  /**
   * 定时检查过期未支付的 Pix 订单
   * 使用 @Cron 装饰器，建议每5分钟执行一次
   */
  async pixExpiredChecker(): Promise<{ checked: number; expired: number }> {
    try {
      this.logger.log('[Cron] 开始检查过期 Pix 订单...');

      // 查找所有 PENDING 且超过有效期的订单
      // 实际应通过 Prisma 查询数据库中的待支付 Pix 订单
      // 这里返回统计信息供上层调用

      return { checked: 0, expired: 0 };
    } catch (error) {
      this.logger.error(
        `[Cron] Pix 过期检查异常: ${error instanceof Error ? error.message : String(error)}`
      );
      return { checked: 0, expired: 0 };
    }
  }

  // ============================================================
  // 内部方法
  // ============================================================

  /**
   * 通过 Asaas API 创建支付账单
   */
  private async createAsaasPayment(order: PaymentOrder): Promise<AsaasPaymentResponse> {
    const paymentPayload = {
      billingType: 'PIX',
      customer: order.customerInfo?.email || `customer_${order.userId}@wopc.local`,
      value: order.amount,
      dueDate: new Date(Date.now() + PixAdapter.QR_CODE_EXPIRY_SECONDS * 1000)
        .toISOString()
        .split('T')[0],
      externalReference: order.orderNo,
      description: order.description || `订单支付 ${order.orderNo}`,
      callbackUrl: `${process.env.API_BASE_URL}/api/payments/webhook/pix`,
      metadata: {
        userId: String(order.userId),
        orderNo: order.orderNo,
        channel: PaymentChannel.PIX,
      },
    };

    return await this.asaasRequest('post', '/payments', paymentPayload);
  }

  /**
   * Asaas API 统一请求封装
   */
  private async asaasRequest<T>(
    method: 'get' | 'post' | 'put' | 'delete',
    path: string,
    data?: unknown
  ): Promise<T> {
    const baseUrl = this.getBaseUrl();
    const headers: Record<string, string> = {
      accept: 'application/json',
      'content-type': 'application/json',
      access_token: this.config.accessToken,
    };

    // 如果没有 accessToken，使用 apiKey
    if (!this.config.accessToken && this.config.apiKey) {
      delete headers.access_token;
      headers['apikey'] = this.config.apiKey;
    }

    const response = await axios({
      method,
      url: `${baseUrl}${path}`,
      headers,
      data,
      timeout: 15000,
    });

    return response.data as T;
  }

  /**
   * 获取 Asaas API 基础 URL
   */
  private getBaseUrl(): string {
    return this.config.environment === 'production'
      ? 'https://www.asaas.com/api/v3'
      : 'https://sandbox.asaas.com/api/v3';
  }

  /**
   * 映射 Asaas 状态到统一状态
   */
  private mapAsaasStatus(asaasStatus: string): PaymentStatus {
    switch (asaasStatus.toUpperCase()) {
      case 'CONFIRMED':
      case 'RECEIVED':
      case 'DONE':
        return PaymentStatus.COMPLETED;
      case 'PENDING':
      case 'AWAITING_PAYMENT':
        return PaymentStatus.PENDING;
      case 'PROCESSING':
        return PaymentStatus.PROCESSING;
      case 'OVERDUE':
        return PaymentStatus.EXPIRED;
      case 'REFUNDED':
        return PaymentStatus.REFUNDED;
      case 'CANCELLED':
        return PaymentStatus.EXPIRED;
      default:
        return PaymentStatus.FAILED;
    }
  }

  /**
   * 映射退款状态
   */
  private mapRefundStatus(status: string): RefundResult['status'] {
    switch (status.toUpperCase()) {
      case 'CONFIRMED':
        return 'succeeded';
      case 'PENDING':
        return 'pending';
      case 'CANCELLED':
        return 'cancelled';
      default:
        return 'failed';
    }
  }

  private handleError(error: unknown, orderNo: string): PaymentResult {
    const errMsg = error instanceof Error ? error.message : String(error);
    this.logger.error(`Pix 创建支付失败: order=${orderNo}, error=${errMsg}`);
    return {
      success: false,
      paymentId: '',
      orderNo,
      status: PaymentStatus.FAILED,
      amount: 0,
      currency: 'BRL',
      channel: PaymentChannel.PIX,
      errorMessage: errMsg,
      errorCode: 'PIX_CREATE_ERROR',
    };
  }

  private createMockPaymentResult(order: PaymentOrder): PaymentResult {
    const mockId = `pix_mock_${order.orderNo}_${Date.now()}`;
    const mockPayload = `00020126580014br.gov.bcb.pix0136${mockId}5204000053039865404${Math.round(order.amount * 100)}5802BR5925WOPC EMPRESA6009SAO PAULO62070503***6304${Math.floor(Math.random() * 99999)}`;
    this.logger.log(`[MOCK] 创建模拟 Pix 支付: id=${mockId}`);

    return {
      success: true,
      paymentId: mockId,
      orderNo: order.orderNo,
      status: PaymentStatus.COMPLETED,
      amount: order.amount,
      currency: 'BRL',
      channel: PaymentChannel.PIX,
      qrCodeContent: mockPayload,
      rawResponse: { mock: true },
    };
  }
}
