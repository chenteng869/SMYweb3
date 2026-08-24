/**
 * Mock 支付提供商实现
 *
 * 仅用于开发/测试环境，生产环境会自动禁用
 * 模拟完整的支付流程：创建订单 → Webhook 回调 → 查询状态 → 退款
 *
 * 使用场景：
 * - 本地开发和单元测试
 * - 集成测试（无需真实支付网关）
 * - UI/UX 原型演示
 */

import { Injectable, Logger } from '@nestjs/common';
import {
  PaymentProvider,
  PaymentOrderInput,
  PaymentOrderResult,
  WebhookEvent,
  RefundResult,
  QueryOrderResult,
} from './payment-provider.interface';
import { PaymentProviderFactory } from './provider.factory';

@Injectable()
export class MockPaymentProvider implements PaymentProvider {
  readonly name = 'mock';
  private readonly logger = new Logger(MockPaymentProvider.name);

  // 内存存储模拟订单状态（仅用于开发测试）
  private mockOrders: Map<
    string,
    {
      orderNo: string;
      status: string;
      amount: string;
      paidAmount?: string;
    }
  > = new Map();

  constructor(private readonly factory: PaymentProviderFactory) {
    this.logger.warn('⚠️  MockPaymentProvider 已初始化。此提供者仅限 dev/test 环境使用！');
    // 立即注册到工厂，确保在 PaymentService 实例化前可用
    this.factory.register(this);
  }

  /**
   * 创建模拟支付订单
   * 返回一个模拟的支付 URL，前端可跳转后自动"支付成功"
   */
  async createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult> {
    this.checkProductionEnvironment();

    const providerOrderId = `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 存储到内存
    this.mockOrders.set(input.orderNo, {
      orderNo: input.orderNo,
      status: 'PENDING',
      amount: input.amount,
    });

    // 生成模拟支付 URL（实际项目中应使用真实的前端 URL）
    const mockPaymentUrl = `${process.env.APP_BASE_URL || 'http://localhost:3000'}/api/payments/mock/success?orderNo=${input.orderNo}&providerOrderId=${providerOrderId}`;

    this.logger.log(
      `[Mock] 创建订单成功: orderNo=${input.orderNo}, providerOrderId=${providerOrderId}, amount=${input.amount} ${input.currency}`
    );

    return {
      providerOrderId,
      paymentUrl: mockPaymentUrl,
      metadata: {
        mockMode: true,
        message: '这是模拟支付，请在测试环境中使用',
        autoPayUrl: mockPaymentUrl,
      },
    };
  }

  /**
   * 验证 Webhook 签名
   * Mock 模式下始终返回 true（无需签名验证）
   */
  verifyWebhook(headers: Record<string, string>, body: unknown): boolean {
    this.checkProductionEnvironment();
    return true;
  }

  /**
   * 解析 Mock Webhook 事件
   * 支持手动触发或自动回调格式
   */
  parseWebhook(body: unknown): WebhookEvent {
    this.checkProductionEnvironment();

    const payload = body as Record<string, any>;

    // 标准化解析逻辑
    const orderNo = payload.orderNo || payload.data?.orderNo || '';
    const providerOrderId = payload.providerOrderId || payload.data?.providerOrderId || '';

    let status: WebhookEvent['status'] = 'PAID';

    // 根据 payload 中的 status 字段判断
    if (payload.status) {
      const statusUpper = payload.status.toUpperCase();
      if (['PAID', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIAL_REFUND'].includes(statusUpper)) {
        status = statusUpper as WebhookEvent['status'];
      }
    }

    // 更新内存中的订单状态
    if (orderNo && this.mockOrders.has(orderNo)) {
      const order = this.mockOrders.get(orderNo)!;
      order.status = status;
      if (payload.paidAmount) {
        order.paidAmount = String(payload.paidAmount);
      } else if (status === 'PAID') {
        order.paidAmount = order.amount; // 默认全额支付
      }
    }

    this.logger.log(`[Mock] 解析 Webhook: orderNo=${orderNo}, status=${status}`);

    return {
      orderNo,
      providerOrderId,
      status,
      paidAmount: payload.paidAmount || this.mockOrders.get(orderNo)?.paidAmount,
      rawPayload: payload,
    };
  }

  /**
   * 模拟退款操作
   * 始终返回成功
   */
  async refund(orderNo: string, reason?: string): Promise<RefundResult> {
    this.checkProductionEnvironment();

    const refundId = `mock_refund_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

    // 更新订单状态为已退款
    if (this.mockOrders.has(orderNo)) {
      const order = this.mockOrders.get(orderNo)!;
      order.status = 'REFUNDED';
    }

    this.logger.log(
      `[Mock] 退款成功: orderNo=${orderNo}, refundId=${refundId}, reason=${reason || '无'}`
    );

    return {
      success: true,
      refundId,
    };
  }

  /**
   * 查询模拟订单状态
   * 返回内存中存储的状态
   */
  async queryOrder(orderNo: string): Promise<QueryOrderResult> {
    this.checkProductionEnvironment();

    const order = this.mockOrders.get(orderNo);

    if (!order) {
      // 订单不存在时返回默认状态
      return {
        status: 'NOT_FOUND',
      };
    }

    this.logger.debug(`[Mock] 查询订单: orderNo=${orderNo}, status=${order.status}`);

    return {
      status: order.status,
      paidAmount: order.paidAmount,
    };
  }

  /**
   * 生产环境安全检查
   * 如果在生产环境使用 Mock 提供者，直接抛出异常
   * @private
   */
  private checkProductionEnvironment(): void {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        '🚫 安全限制：MockPaymentProvider 禁止在生产环境使用！请配置真实的支付提供商。'
      );
    }
  }

  /**
   * 清理内存中的模拟数据（用于测试）
   * @internal 仅用于单元测试
   */
  clearMockData(): void {
    this.mockOrders.clear();
    this.logger.warn('[Mock] 已清理所有模拟订单数据');
  }
}
