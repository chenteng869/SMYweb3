import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import {
  PaymentProvider,
  PaymentOrderInput,
  PaymentOrderResult,
} from './providers/payment-provider.interface';
import { PaymentProviderFactory } from './providers/provider.factory';
import { CreatePaymentOrderDto } from './dto/create-payment-order.dto';
import { PaymentOrderDto } from './dto/payment-order.dto';
import { PaymentWebhookDto } from './dto/payment-webhook.dto';
import { RefundPaymentDto } from './dto/refund-payment.dto';
import { PrismaService } from '../../common/prisma.service';
import { LedgerService } from '../ledger/ledger.service';

/**
 * 支付服务 — 生产级安全实现
 *
 * 安全特性：
 * 1. Webhook 幂等处理（idempotencyKey + DB 去重）
 * 2. 双向记账（通过 LedgerService）
 * 3. 签名验证（通过 Provider.verifyWebhook）
 * 4. 状态机保护（防止重复支付/退款）
 * 5. 审计日志
 */
@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
    private readonly prisma: PrismaService,
    private readonly ledger: LedgerService,
    private readonly providerFactory: PaymentProviderFactory
  ) {}

  /**
   * 按渠道名解析 Provider；未指定或未注册时回退到 DEFAULT_PAYMENT_PROVIDER（默认 mock）。
   * 之前这里是构造函数里固定一次的单例，导致无论订单选了哪个渠道，实际都只会走同一个
   * Provider——本方法让每笔订单能按自己的 paymentMethod/provider 字段真正路由到不同渠道。
   */
  private resolveProvider(name?: string): PaymentProvider {
    if (name && this.providerFactory.has(name)) {
      return this.providerFactory.get(name);
    }
    return this.providerFactory.getDefault();
  }

  /**
   * 创建支付订单
   */
  async createOrder(dto: CreatePaymentOrderDto): Promise<PaymentOrderDto> {
    const orderNo = `WOPC${Date.now()}${Math.random().toString(36).slice(2, 8)}`;

    // 冻结用户余额（如果是从钱包支付）
    if (dto.paymentMethod === 'wallet') {
      try {
        await this.ledger.freeze({
          userId: dto.userId,
          amount: String(dto.amount),
          currency: 'USD',
          refType: 'PAYMENT_ORDER',
          refId: orderNo,
          idempotencyKey: `freeze:${orderNo}`,
        });
      } catch (e) {
        throw new BadRequestException({
          code: 'FREEZE_FAILED',
          message: '冻结资金失败，请检查余额',
        });
      }
    }

    const metadata = dto.description ? JSON.stringify({ description: dto.description }) : null;
    const provider =
      dto.paymentMethod !== 'wallet' ? this.resolveProvider(dto.paymentMethod) : null;

    let order = await this.prisma.paymentOrder.create({
      data: {
        orderNo,
        userId: dto.userId,
        amount: String(dto.amount),
        currency: dto.currency || 'USD',
        provider: provider ? provider.name : dto.paymentMethod || null,
        status: 'PENDING',
        metadata,
      },
    });

    // 调用第三方支付 Provider 创建订单
    if (provider) {
      try {
        const input: PaymentOrderInput = {
          orderNo,
          amount: order.amount,
          currency: order.currency,
          subject: dto.description || 'WOPC Payment',
          notifyUrl: `${this.configService.get<string>('API_BASE_URL')}/api/v1/payments/webhook`,
          returnUrl: dto.returnUrl || '',
          userId: dto.userId,
        };

        const providerResult = await provider.createOrder(input);

        // 更新订单的第三方信息（重新赋值给 order，避免下面返回创建时的旧快照）
        order = await this.prisma.paymentOrder.update({
          where: { id: order.id },
          data: {
            providerOrderId: providerResult.providerOrderId,
            ...(providerResult.paymentUrl
              ? { metadata: JSON.stringify({ paymentUrl: providerResult.paymentUrl }) }
              : {}),
            status: 'PROCESSING',
          },
        });
      } catch (e) {
        this.logger.error(`[Payment] createOrder failed: ${e instanceof Error ? e.message : e}`);
        // 回滚冻结
        try {
          await this.ledger.unfreeze({
            userId: dto.userId,
            amount: String(dto.amount),
            currency: 'USD',
            refType: 'PAYMENT_ORDER',
            refId: orderNo,
            idempotencyKey: `unfreeze:create-fail:${orderNo}`,
          });
        } catch (unfreezeErr) {
          this.logger.error(
            `[Payment] unfreeze after createOrder failed: ${unfreezeErr instanceof Error ? unfreezeErr.message : unfreezeErr}`
          );
        }
        throw new BadRequestException({
          code: 'PAYMENT_CREATE_FAILED',
          message: '创建支付失败，请稍后重试',
        });
      }
    }

    this.eventEmitter.emit('payment.order.created', {
      orderId: order.id,
      userId: order.userId,
      amount: order.amount,
    });

    return order as unknown as PaymentOrderDto;
  }

  /**
   * 处理支付回调（Webhook）— 幂等 + 账本事务
   *
   * 核心流程：
   * 1. 验签 → 2. 幂等检查 → 3. 写 webhook 记录 → 4. 更新订单 → 5. 入账
   */
  async handleWebhook(
    payload: PaymentWebhookDto
  ): Promise<{ success: boolean; duplicated?: boolean; alreadyPaid?: boolean }> {
    // 1. 验签（按 payload.provider 选择对应渠道的验签逻辑，而不是固定用一个 Provider）
    const provider = this.resolveProvider(payload.provider);
    const isValid = provider.verifyWebhook(payload.headers || {}, payload.body);
    if (!isValid) {
      this.logger.error('[Payment] Webhook signature verification failed');
      throw new BadRequestException({ code: 'WEBHOOK_SIGNATURE_INVALID', message: '回调签名无效' });
    }

    // 确保幂等键存在
    const idemKey = payload.idempotencyKey || `whk:${payload.orderNo}:${Date.now()}`;

    // 2-5. 原子事务
    return this.prisma.$transaction(async (tx) => {
      // 2. 幂等：检查是否已处理过该事件
      const existing = await tx.paymentWebhook.findUnique({
        where: { idempotencyKey: idemKey },
      });
      if (existing) {
        this.logger.log(`[Payment] Duplicated webhook: ${idemKey}`);
        return { success: true, duplicated: true };
      }

      // 3. 写入 webhook 记录
      await tx.paymentWebhook.create({
        data: {
          provider: payload.provider || 'unknown',
          idempotencyKey: idemKey,
          payload: JSON.stringify(payload.body),
          processed: false,
        },
      });

      // 4. 查找并更新订单状态
      if (!payload.orderNo) {
        return { success: true };
      }

      const order = await tx.paymentOrder.findUnique({
        where: { orderNo: payload.orderNo },
      });
      if (!order) {
        return { success: true };
      }

      // 防止重复入账
      if (order.status === 'PAID') {
        this.logger.log(`[Payment] Order already paid: ${payload.orderNo}`);
        return { success: true, alreadyPaid: true };
      }

      await tx.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: 'PAID',
          paidAt: new Date(),
          ...(payload.transactionId ? { providerOrderId: payload.transactionId } : {}),
        },
      });

      // 标记 webhook 已处理
      await tx.paymentWebhook.updateMany({
        where: { idempotencyKey: idemKey },
        data: { processed: true },
      });

      // 5. 通过 LedgerService 入账（CREDIT）
      try {
        await this.ledger.credit({
          userId: order.userId!,
          amount: order.amount,
          currency: order.currency,
          type: 'payment_success',
          refType: 'PAYMENT_ORDER',
          refId: String(order.id),
          idempotencyKey: `credit:webhook:${order.orderNo}:${Date.now()}`,
          description: `支付成功入账: ${order.amount} ${order.currency} [订单: ${order.orderNo}]`,
        });
      } catch (ledgerErr) {
        // 账本写入失败不回滚支付（已确认收款），记录告警
        this.logger.error(
          `[Payment] Ledger credit failed after payment confirmed! order=${order.orderNo}`,
          ledgerErr instanceof Error ? ledgerErr.stack : ledgerErr
        );
        // TODO: 发送告警通知运维手动处理
      }

      this.eventEmitter.emit('payment.completed', {
        orderId: order.id,
        orderNo: order.orderNo,
        userId: order.userId,
        amount: order.amount,
      });

      return { success: true };
    });
  }

  /**
   * 查询订单状态
   */
  async queryOrder(orderNo: string): Promise<PaymentOrderDto> {
    const order = await this.prisma.paymentOrder.findUnique({
      where: { orderNo },
    });
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: '订单不存在' });
    }
    return order as unknown as PaymentOrderDto;
  }

  /**
   * 退款
   */
  async refund(refundDto: RefundPaymentDto): Promise<{ success: boolean; refundId?: string }> {
    const order = await this.prisma.paymentOrder.findUnique({
      where: { orderNo: refundDto.orderNo },
    });
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: '订单不存在' });
    }
    if (order.status !== 'PAID') {
      throw new BadRequestException({
        code: 'INVALID_STATUS',
        message: '只有已支付的订单才能退款',
      });
    }

    // 第三方退款：用第三方侧的订单号(providerOrderId)而不是我方业务订单号，
    // 否则真实渠道（Stripe 等）根本查不到对应交易
    const provider = this.resolveProvider(order.provider || undefined);
    const result = await provider.refund(order.providerOrderId || order.orderNo, refundDto.reason);

    if (result.success) {
      // 更新订单状态
      await this.prisma.paymentOrder.update({
        where: { id: order.id },
        data: { status: 'REFUNDED', refundedAt: new Date() },
      });

      // 出账（DEBIT）— 扣减用户余额
      try {
        await this.ledger.debit({
          userId: order.userId!,
          amount: order.amount,
          currency: order.currency,
          type: 'refund',
          refType: 'PAYMENT_ORDER',
          refId: String(order.id),
          idempotencyKey: `debit:refund:${order.orderNo}:${Date.now()}`,
          description: `退款出账: ${order.amount} ${order.currency} [订单: ${order.orderNo}]`,
        });
      } catch (ledgerErr) {
        this.logger.error(`[Payment] Refund ledger debit failed`, ledgerErr);
      }
    }

    return result;
  }

  /**
   * 同步第三方订单状态
   */
  async syncOrderStatus(orderNo: string): Promise<PaymentOrderDto> {
    const order = await this.prisma.paymentOrder.findUnique({
      where: { orderNo },
    });
    if (!order) {
      throw new NotFoundException({ code: 'ORDER_NOT_FOUND', message: '订单不存在' });
    }

    const provider = this.resolveProvider(order.provider || undefined);
    const remoteStatus = await provider.queryOrder(order.providerOrderId || order.orderNo);

    if (remoteStatus.status !== order.status) {
      const updated = await this.prisma.paymentOrder.update({
        where: { id: order.id },
        data: {
          status: remoteStatus.status as any,
          ...(remoteStatus.paidAmount ? { paidAmount: remoteStatus.paidAmount } : {}),
        },
      });
      return updated as unknown as PaymentOrderDto;
    }

    return order as unknown as PaymentOrderDto;
  }

  /**
   * 校验指定渠道的 Webhook 签名（供调试端点使用），真正委托给对应 Provider，
   * 而不是像之前那样直接硬编码返回 valid:true。
   */
  verifyWebhookSignature(
    providerName: string,
    headers: Record<string, string>,
    body: unknown
  ): boolean {
    return this.resolveProvider(providerName).verifyWebhook(headers, body);
  }

  // ===== 兼容旧 Controller 接口的方法 =====

  /**
   * 创建支付（兼容旧接口）
   *
   * /payment-gateway/create 实际校验的是 CreatePaymentDto（渠道字段叫 channel，
   * 值形如 'STRIPE'/'USDT_TRC20'），而 createOrder() 读的是 paymentMethod（形如 'stripe'）。
   * 这里之前直接透传，导致公开 API 传 channel 选渠道从未生效过——统一在这里做映射。
   */
  async createPayment(dto: CreatePaymentOrderDto & { channel?: string }): Promise<any> {
    const paymentMethod =
      dto.paymentMethod ||
      (dto.channel ? dto.channel.toLowerCase().replace('_trc20', '') : undefined);
    return this.createOrder({ ...dto, paymentMethod });
  }

  /**
   * 查询支付状态（兼容旧接口）
   */
  async queryPayment(id: string): Promise<any> {
    return this.queryOrder(id);
  }

  /**
   * 退款（兼容旧接口）
   */
  async refundPayment(dto: {
    paymentId?: string;
    orderNo?: string;
    reason?: string;
  }): Promise<any> {
    const orderNo = dto.orderNo || dto.paymentId || '';
    return this.refund({ orderNo, reason: dto.reason });
  }

  /**
   * 支付列表（桩实现）
   */
  async getPaymentList(_query: any, _userId?: number): Promise<any> {
    const { page = 1, pageSize = 20, userId, status, currency } = _query || {};
    const where: any = {};
    if (userId) where.userId = userId;
    if (_userId) where.userId = _userId;
    if (status) where.status = status;
    if (currency) where.currency = currency;

    const [items, total] = await Promise.all([
      this.prisma.paymentOrder.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.paymentOrder.count({ where }),
    ]);

    return { items, total, page, pageSize };
  }

  /**
   * 支付统计（桩实现）
   */
  async getPaymentStats(_userId?: number, _dateFrom?: string, _dateTo?: string): Promise<any> {
    const where: any = {};
    if (_userId) where.userId = _userId;
    if (_dateFrom || _dateTo) {
      where.createdAt = {};
      if (_dateFrom) where.createdAt.gte = new Date(_dateFrom);
      if (_dateTo) where.createdAt.lte = new Date(_dateTo);
    }

    const [totalCount, statusBreakdown] = await Promise.all([
      this.prisma.paymentOrder.count({ where }),
      this.prisma.paymentOrder.groupBy({
        by: ['status'],
        where,
        _count: true,
      }),
    ]);

    return {
      totalCount,
      totalPaidAmount: '0', // String 类型字段无法直接聚合，需应用层计算
      statusBreakdown: statusBreakdown.map((s) => ({
        status: s.status,
        count: s._count,
        amount: '0',
      })),
    };
  }
}
