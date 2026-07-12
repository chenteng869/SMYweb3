/**
 * 支付事件类型定义
 * 定义 Webhook 回调事件类型与事件枚举
 */

import { PaymentChannel } from './payment-provider.interface';

// ============================================================
// Webhook 事件枚举
// ============================================================

/** Stripe Webhook 事件类型 */
export const STRIPE_WEBHOOK_EVENTS = {
  /** 支付成功 */
  PAYMENT_INTENT_SUCCEEDED: 'payment_intent.succeeded',
  /** 支付失败 */
  PAYMENT_INTENT_PAYMENT_FAILED: 'payment_intent.payment_failed',
  /** 支付处理中 */
  PAYMENT_INTENT_PROCESSING: 'payment_intent.processing',
  /** 退款成功 */
  CHARGE_REFUNDED: 'charge.refunded',
  /** 退款失败 */
  CHARGE_REFUND_FAILED: 'charge.refund.failed',
  /** Checkout Session 完成 */
  CHECKOUT_SESSION_COMPLETED: 'checkout.session.completed',
  /** Checkout Session 过期 */
  CHECKOUT_SESSION_EXPIRED: 'checkout.session.expired',
} as const;

/** USDT TRC20 Webhook 事件类型 */
export const USDT_WEBHOOK_EVENTS = {
  /** 入账检测到新交易 */
  TRANSACTION_DETECTED: 'transaction.detected',
  /** 交易确认完成（达到所需区块数） */
  TRANSACTION_CONFIRMED: 'transaction.confirmed',
  /** 交易确认数不足 */
  TRANSACTION_PENDING: 'transaction.pending',
  /** 交易在链上未找到/回滚 */
  TRANSACTION_REVERTED: 'transaction.reverted',
} as const;

/** Pix Webhook 事件类型 */
export const PIX_WEBHOOK_EVENTS = {
  /** Pix 支付成功确认 */
  PAYMENT_CONFIRMED: 'payment.confirmed',
  /** Pix 支付失败 */
  PAYMENT_FAILED: 'payment.failed',
  /** Pix 支付已创建但待付款 */
  PAYMENT_CREATED: 'payment.created',
  /** Pix 支付过期/取消 */
  PAYMENT_EXPIRED: 'payment.expired',
  /** 退款通知 */
  REFUND_RECEIVED: 'refund.received',
} as const;

/** GrabPay Webhook 事件类型 */
export const GRABPAY_WEBHOOK_EVENTS = {
  /** OAuth 授权完成 */
  AUTHORIZATION_COMPLETED: 'authorization.completed',
  /** 支付扣款成功 */
  CHARGE_SUCCEEDED: 'charge.succeeded',
  /** 支付扣款失败 */
  CHARGE_FAILED: 'charge.failed',
  /** 退款完成 */
  REFUND_SUCCEEDED: 'refund.succeeded',
  /** Token 刷新 */
  TOKEN_REFRESHED: 'token.refreshed',
} as const;

/** Wire Transfer 事件类型（人工审核触发） */
export const WIRE_WEBHOOK_EVENTS = {
  /** 人工审核通过 */
  MANUAL_APPROVED: 'manual.approved',
  /** 人工审核拒绝 */
  MANUAL_REJECTED: 'manual.rejected',
  /** 对账匹配成功 */
  RECONCILIATION_MATCHED: 'reconciliation.matched',
  /** 对账差异告警 */
  RECONCILIATION_MISMATCH: 'reconciliation.mismatch',
} as const;

// ============================================================
// 统一事件映射
// ============================================================

/** 全部渠道的事件类型映射 */
export const WEBHOOK_EVENT_MAP: Record<PaymentChannel, Readonly<{ [key: string]: string }>> = {
  [PaymentChannel.STRIPE]: STRIPE_WEBHOOK_EVENTS,
  [PaymentChannel.USDT_TRC20]: USDT_WEBHOOK_EVENTS,
  [PaymentChannel.PIX]: PIX_WEBHOOK_EVENTS,
  [PaymentChannel.GRABPAY]: GRABPAY_WEBHOOK_EVENTS,
  [PaymentChannel.WIRE]: WIRE_WEBHOOK_EVENTS,
};

// ============================================================
// 内部事件发布类型（用于 EventEmitter）
// ============================================================

/** 支付网关内部事件基类 */
export class PaymentEvent {
  constructor(
    public readonly eventName: string,
    public readonly payload: Record<string, unknown>
  ) {}
}

/** 支付创建事件 */
export class PaymentCreatedEvent extends PaymentEvent {
  constructor(payload: {
    paymentId: string;
    orderNo: string;
    channel: PaymentChannel;
    amount: number;
  }) {
    super('payment.created', payload);
  }
}

/** 支付完成事件 */
export class PaymentCompletedEvent extends PaymentEvent {
  constructor(payload: { paymentId: string; orderNo: string; userId: number; amount: number }) {
    super('payment.completed', payload);
  }
}

/** 支付失败事件 */
export class PaymentFailedEvent extends PaymentEvent {
  constructor(payload: { paymentId: string; orderNo: string; reason: string }) {
    super('payment.failed', payload);
  }
}

/** 支付退款事件 */
export class PaymentRefundedEvent extends PaymentEvent {
  constructor(payload: { paymentId: string; refundId: string; amount: number }) {
    super('payment.refunded', payload);
  }
}

/** 支付过期事件 */
export class PaymentExpiredEvent extends PaymentEvent {
  constructor(payload: { paymentId: string; orderNo: string }) {
    super('payment.expired', payload);
  }
}
