/**
 * GrabPay 电子钱包策略适配器
 * 基于 GrabPay OAuth 2.0 API 实现 IPaymentProvider 接口
 * 支持 新加坡(SGD)/马来西亚(MYR)/泰国(THB)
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

/** GrabPay OAuth 配置 */
interface GrabPayConfig {
  clientId: string;
  clientSecret: string;
  oauthRedirectUri: string;
  /** sandbox | live */
  environment: string;
  partnerGroupId: string;
  merchantId: string;
}

/** OAuth Token 信息 */
interface OAuthTokenInfo {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  tokenType: string;
  scope: string;
  createdAt: Date;
}

/** GrabPay 授权会话 */
interface GrabPayAuthSession {
  sessionID: string;
  authorizeURL: string;
  expiryAt: Date;
}

@Injectable()
export class GrabPayAdapter implements IPaymentProvider {
  readonly channel = PaymentChannel.GRABPAY;

  private readonly logger = new Logger(GrabPayAdapter.name);
  private config: GrabPayConfig;
  private tokenCache: OAuthTokenInfo | null = null;
  /** 内存缓存授权会话 */
  private authSessionCache: Map<string, GrabPayAuthSession> = new Map();

  /** 最小金额 */
  private static readonly MIN_AMOUNT = 1;
  /** 最大金额 */
  private static readonly MAX_AMOUNT = 50000;
  /** OAuth Session 过期时间（分钟） */
  private static readonly SESSION_EXPIRY_MINUTES = 15;
  /** Token 提前刷新阈值（秒） */
  private static readonly TOKEN_REFRESH_THRESHOLD = 300;

  constructor() {
    this.config = {
      clientId: process.env.GRABPAY_CLIENT_ID || '',
      clientSecret: process.env.GRABPAY_CLIENT_SECRET || '',
      oauthRedirectUri: process.env.GRABPAY_OAUTH_REDIRECT_URI || '',
      environment: process.env.GRABPAY_ENVIRONMENT || 'sandbox',
      partnerGroupId: process.env.GRABPAY_PARTNER_GROUP_ID || '',
      merchantId: process.env.GRABPAY_MERCHANT_ID || '',
    };

    this.logger.log(
      `GrabPay 适配器初始化完成 [env=${this.config.environment}, mode=${this.isMockMode() ? 'MOCK' : 'LIVE'}]`
    );
  }

  isMockMode(): boolean {
    return process.env.PAYMENT_MODE === 'mock' || !this.config.clientId;
  }

  getSupportedCurrencies(): string[] {
    return SUPPORTED_CURRENCIES[PaymentChannel.GRABPAY];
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
   * 创建 GrabPay 支付
   * 通过 OAuth 发起支付授权流程
   */
  async createPayment(order: PaymentOrder): Promise<PaymentResult> {
    try {
      if (this.isMockMode()) {
        return this.createMockPaymentResult(order);
      }

      if (!this.supportsCurrency(order.currency)) {
        throw new Error(`GrabPay 不支持货币: ${order.currency}`);
      }

      if (order.amount < GrabPayAdapter.MIN_AMOUNT) {
        throw new Error(`最低支付金额 ${GrabPayAdapter.MIN_AMOUNT} ${order.currency}`);
      }
      if (order.amount > GrabPayAdapter.MAX_AMOUNT) {
        throw new Error(`最大支付金额 ${GrabPayAdapter.MAX_AMOUNT} ${order.currency}`);
      }

      // Step 1: 创建 OAuth 授权会话
      const authSession = await this.createOAuthSession(order);

      // Step 2: 生成授权 URL
      const authorizeUrl = this.oauthAuthorizeUrl(authSession.sessionID);

      this.logger.log(
        `GrabPay 支付已创建: session=${authSession.sessionID}, order=${order.orderNo}, amount=${order.amount} ${order.currency}`
      );

      return {
        success: true,
        paymentId: authSession.sessionID,
        orderNo: order.orderNo,
        status: PaymentStatus.PENDING,
        amount: order.amount,
        currency: order.currency.toUpperCase(),
        channel: PaymentChannel.GRABPAY,
        authorizeUrl,
        expiresAt: authSession.expiryAt,
        rawResponse: {
          sessionID: authSession.sessionID,
          authorizeURL: authorizeUrl,
        } as Record<string, unknown>,
      };
    } catch (error) {
      return this.handleError(error, order.orderNo);
    }
  }

  /**
   * 完成 OAuth 回调
   * 用户在 Grab App 授权后回调此接口完成扣款
   */
  async completeOAuth(sessionID: string, oauthCode: string): Promise<PaymentResult> {
    try {
      // 用 authorization code 换取 access token
      const tokenInfo = await this.exchangeCodeForToken(oauthCode);

      // 用 token 完成 charge
      const chargeResult = await this.completeCharge(sessionID, tokenInfo.accessToken);

      this.logger.log(
        `GrabPay OAuth 完成: session=${sessionID}, chargeStatus=${chargeResult.status}`
      );

      return {
        success: chargeResult.status === 'charge.success',
        paymentId: (chargeResult as any).requestID || sessionID,
        orderNo: '',
        status: this.mapChargeStatus((chargeResult as any).status),
        amount: (chargeResult as any).amount || 0,
        currency: (chargeResult as any).currency || 'SGD',
        channel: PaymentChannel.GRABPAY,
        rawResponse: chargeResult as unknown as Record<string, unknown>,
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`GrabPay OAuth 完成失败: session=${sessionID}, error=${errMsg}`);
      return {
        success: false,
        paymentId: sessionID,
        orderNo: '',
        status: PaymentStatus.FAILED,
        amount: 0,
        currency: 'SGD',
        channel: PaymentChannel.GRABPAY,
        errorMessage: errMsg,
      };
    }
  }

  /**
   * 发起退款
   * 通过 GrabPay API 请求退款
   */
  async refund(paymentId: string, amount?: number, reason?: string): Promise<RefundResult> {
    try {
      if (this.isMockMode()) {
        return {
          success: true,
          paymentId,
          refundId: `gp_ref_mock_${Date.now()}`,
          amount: amount ?? 0,
          currency: 'SGD',
          status: 'succeeded',
          reason,
        };
      }

      const token = await this.getValidAccessToken();

      const response = await this.grabApiRequest('post', '/charges/refund', token, {
        requestID: paymentId,
        refundAmount: amount,
        refundReason: reason || 'customer_request',
      });

      this.logger.log(
        `GrabPay 退款已发起: paymentId=${paymentId}, refundId=${(response as any).refundID}`
      );

      return {
        success: (response as any).refundStatus === 'refund.success',
        paymentId,
        refundId: (response as any).refundID || `gp_ref_${Date.now()}`,
        amount: (response as any).refundAmount || (amount ?? 0),
        currency: (response as any).currency || 'SGD',
        status: this.mapRefundStatus((response as any).refundStatus),
        reason,
        rawResponse: response as unknown as Record<string, unknown>,
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`GrabPay 退款失败: paymentId=${paymentId}, error=${errMsg}`);
      return {
        success: false,
        paymentId,
        refundId: '',
        amount: amount ?? 0,
        currency: 'SGD',
        status: 'failed',
        errorMessage: errMsg,
      };
    }
  }

  /**
   * 查询 GrabPay 订单状态
   */
  async queryStatus(paymentId: string): Promise<PaymentStatus> {
    try {
      if (this.isMockMode()) return PaymentStatus.COMPLETED;

      const token = await this.getValidAccessToken();
      const response = await this.grabApiRequest(
        'get',
        `/charges/status?requestID=${paymentId}`,
        token
      );

      return this.mapChargeStatus((response as any).status);
    } catch (error) {
      this.logger.warn(`查询 GrabPay 状态失败: paymentId=${paymentId}`);
      return PaymentStatus.FAILED;
    }
  }

  /**
   * 处理 GrabPay Webhook 回调
   */
  async handleWebhook(payload: unknown, signature?: string): Promise<WebhookResult> {
    try {
      const data =
        typeof payload === 'string' ? JSON.parse(payload) : (payload as Record<string, unknown>);

      if (signature && !this.validateWebhookSignature(payload, signature)) {
        return {
          success: false,
          eventType: 'signature.invalid',
          paymentId: '',
          status: PaymentStatus.FAILED,
          errorMessage: 'GrabPay Webhook 签名无效',
        };
      }

      const eventType = data.eventType || data.event_type || 'unknown';
      const requestID = data.requestID || data.request_id || '';
      const chargeStatus = data.chargeStatus || data.charge_status || '';

      this.logger.log(
        `[GrabPay Webhook] event=${eventType}, requestID=${requestID}, status=${chargeStatus}`
      );

      return {
        success: true,
        eventType: eventType as string,
        paymentId: requestID as string,
        status: this.mapChargeStatus(chargeStatus as string),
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
   * 验证 GrabPay Webhook 签名
   * GrabPay 使用 HMAC-SHA256 签名验证: HMAC-SHA256(body, client_secret)
   */
  validateWebhookSignature(payload: unknown, signature: string): boolean {
    if (!signature) {
      this.logger.warn('[validateWebhookSignature] 缺少签名参数');
      return false;
    }

    // 生产环境必须配置 GRABPAY_WEBHOOK_SECRET
    const webhookSecret = process.env.GRABPAY_WEBHOOK_SECRET;
    if (!webhookSecret) {
      this.logger.warn(
        '[validateWebhookSignature] 未配置 GRABPAY_WEBHOOK_SECRET，跳过签名验证（生产环境必须配置）'
      );
      return true; // 开发环境放行
    }

    try {
      const payloadStr = typeof payload === 'string' ? payload : JSON.stringify(payload);
      const expectedSig = crypto
        .createHmac('sha256', webhookSecret)
        .update(payloadStr)
        .digest('hex');

      const isValid = expectedSig === signature;
      if (!isValid) {
        this.logger.warn(
          `[validateWebhookSignature] GrabPay签名不匹配! expected=${expectedSig.substring(0, 16)}..., got=${signature.substring(0, 16)}...`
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

  // ============================================================
  // OAuth 方法
  // ============================================================

  /**
   * 生成 OAuth 授权 URL
   */
  oauthAuthorizeUrl(sessionID: string): string {
    const baseUrl = this.getBaseUrl();
    const params = new URLSearchParams({
      client_id: this.config.clientId,
      response_type: 'code',
      state: sessionID,
      redirect_uri: this.config.oauthRedirectUri,
      scope: 'openid grabpay.pay',
    });
    return `${baseUrl}/oauth2/authorize?${params.toString()}`;
  }

  /**
   * 刷新 Access Token
   */
  async refreshToken(): Promise<OAuthTokenInfo> {
    try {
      const response = await axios.post(
        `${this.getBaseUrl()}/oauth2/token`,
        new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: this.tokenCache?.refreshToken || '',
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
        }).toString(),
        {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          timeout: 10000,
        }
      );

      this.tokenCache = {
        accessToken: response.data.access_token,
        refreshToken: response.data.refresh_token,
        expiresIn: response.data.expires_in,
        tokenType: response.data.token_type,
        scope: response.data.scope,
        createdAt: new Date(),
      };

      this.logger.log('GrabPay Token 刷新成功');
      return this.tokenCache;
    } catch (error) {
      this.logger.error(
        `GrabPay Token 刷新失败: ${error instanceof Error ? error.message : String(error)}`
      );
      throw new Error(`刷新 Token 失败: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * 获取有效的 Access Token（自动刷新）
   */
  async getValidAccessToken(): Promise<string> {
    if (!this.tokenCache) {
      await this.refreshToken();
      return this.tokenCache!.accessToken;
    }

    const elapsedSec = Math.floor((Date.now() - this.tokenCache.createdAt.getTime()) / 1000);
    if (elapsedSec > this.tokenCache.expiresIn - GrabPayAdapter.TOKEN_REFRESH_THRESHOLD) {
      await this.refreshToken();
    }

    return this.tokenCache!.accessToken;
  }

  // ============================================================
  // 内部方法
  // ============================================================

  /**
   * 创建 OAuth 授权会话
   */
  private async createOAuthSession(order: PaymentOrder): Promise<GrabPayAuthSession> {
    const token = await this.getValidAccessToken();

    const response = await this.grabApiRequest('post', '/charges/oauth/authorize', token, {
      partnerGroupID: this.config.partnerGroupId,
      merchantID: this.config.merchantId,
      partnerID: this.config.clientId,
      currency: order.currency.toUpperCase(),
      amount: order.amount,
      description: order.description || `WOPC Order ${order.orderNo}`,
      redirectURL: this.config.oauthRedirectUri,
      metadata: {
        orderNo: order.orderNo,
        userId: String(order.userId),
      },
    });

    const session: GrabPayAuthSession = {
      sessionID: (response as any).sessionID || (response as any).requestID || `sess_${Date.now()}`,
      authorizeURL: (response as any).authorizeURL || '',
      expiryAt: new Date(Date.now() + GrabPayAdapter.SESSION_EXPIRY_MINUTES * 60 * 1000),
    };

    this.authSessionCache.set(order.orderNo, session);
    return session;
  }

  /**
   * 用 Authorization Code 换取 Token
   */
  private async exchangeCodeForToken(code: string): Promise<OAuthTokenInfo> {
    const response = await axios.post(
      `${this.getBaseUrl()}/oauth2/token`,
      new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: this.config.oauthRedirectUri,
        client_id: this.config.clientId,
        client_secret: this.config.clientSecret,
      }).toString(),
      {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        timeout: 10000,
      }
    );

    return {
      accessToken: response.data.access_token,
      refreshToken: response.data.refresh_token,
      expiresIn: response.data.expires_in,
      tokenType: response.data.token_type,
      scope: response.data.scope,
      createdAt: new Date(),
    };
  }

  /**
   * 完成 Charge 扣款
   */
  private async completeCharge(
    sessionID: string,
    accessToken: string
  ): Promise<Record<string, unknown>> {
    const response = await this.grabApiRequest('post', '/charges/oauth/complete', accessToken, {
      sessionID,
      partnerGroupID: this.config.partnerGroupId,
      merchantID: this.config.merchantId,
    });
    return response as unknown as Record<string, unknown>;
  }

  /**
   * GrabPay API 统一请求封装
   */
  private async grabApiRequest<T>(
    method: 'get' | 'post',
    path: string,
    accessToken: string,
    data?: unknown
  ): Promise<T> {
    const response = await axios({
      method,
      url: `${this.getBaseUrl()}${path}`,
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
        'X-GrabPay-Partner-ID': this.config.clientId,
      },
      data,
      timeout: 15000,
    });
    return response.data as T;
  }

  private getBaseUrl(): string {
    return this.config.environment === 'live' ? 'https://id.grab.com' : 'https://test.id.grab.com';
  }

  private mapChargeStatus(status: string): PaymentStatus {
    switch (status?.toLowerCase()) {
      case 'charge.success':
      case 'succeeded':
        return PaymentStatus.COMPLETED;
      case 'charge.pending':
      case 'pending':
        return PaymentStatus.PROCESSING;
      case 'charge.failed':
      case 'failed':
        return PaymentStatus.FAILED;
      case 'charge.cancelled':
      case 'cancelled':
        return PaymentStatus.EXPIRED;
      default:
        return PaymentStatus.PENDING;
    }
  }

  private mapRefundStatus(status: string): RefundResult['status'] {
    switch (status?.toLowerCase()) {
      case 'refund.success':
        return 'succeeded';
      case 'refund.pending':
        return 'pending';
      default:
        return 'failed';
    }
  }

  private handleError(error: unknown, orderNo: string): PaymentResult {
    const errMsg = error instanceof Error ? error.message : String(error);
    this.logger.error(`GrabPay 创建支付失败: order=${orderNo}, error=${errMsg}`);
    return {
      success: false,
      paymentId: '',
      orderNo,
      status: PaymentStatus.FAILED,
      amount: 0,
      currency: 'SGD',
      channel: PaymentChannel.GRABPAY,
      errorMessage: errMsg,
      errorCode: 'GRABPAY_CREATE_ERROR',
    };
  }

  private createMockPaymentResult(order: PaymentOrder): PaymentResult {
    const mockSessionId = `gp_session_${order.orderNo}_${Date.now()}`;
    this.logger.log(`[MOCK] 创建模拟 GrabPay 支付: session=${mockSessionId}`);

    return {
      success: true,
      paymentId: mockSessionId,
      orderNo: order.orderNo,
      status: PaymentStatus.COMPLETED,
      amount: order.amount,
      currency: order.currency.toUpperCase(),
      channel: PaymentChannel.GRABPAY,
      authorizeUrl: `${process.env.API_BASE_URL}/api/payments/mock-grabpay-success?session=${mockSessionId}`,
      rawResponse: { mock: true },
    };
  }
}
