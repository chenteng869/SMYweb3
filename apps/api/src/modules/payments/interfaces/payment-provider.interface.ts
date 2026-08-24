/**
 * 支付提供者接口定义
 * 聚合支付网关统一接口，所有支付渠道适配器必须实现此接口
 * 策略模式 (Strategy Pattern) 核心
 */

import { Logger } from '@nestjs/common';

// ============================================================
// 枚举定义
// ============================================================

/** 支付渠道枚举 */
export enum PaymentChannel {
  /** Stripe 信用卡/借记卡支付 */
  STRIPE = 'STRIPE',
  /** USDT TRC20 链上转账 */
  USDT_TRC20 = 'USDT_TRC20',
  /** 巴西 Pix 即时支付 */
  PIX = 'PIX',
  /** 新加坡/东南亚 GrabPay 电子钱包 */
  GRABPAY = 'GRABPAY',
  /** 银行电汇/国际汇款 */
  WIRE = 'WIRE',
}

/** 支付状态枚举 */
export enum PaymentStatus {
  /** 待支付 - 订单已创建，等待用户付款 */
  PENDING = 'PENDING',
  /** 处理中 - 支付已发起，等待确认 */
  PROCESSING = 'PROCESSING',
  /** 已完成 - 支付成功到账 */
  COMPLETED = 'COMPLETED',
  /** 失败 - 支付失败或被拒绝 */
  FAILED = 'FAILED',
  /** 已退款 - 退款成功 */
  REFUNDED = 'REFUNDED',
  /** 已过期 - 超时未支付自动取消 */
  EXPIRED = 'EXPIRED',
}

/** 支持的货币列表 */
export const SUPPORTED_CURRENCIES: Record<PaymentChannel, string[]> = {
  [PaymentChannel.STRIPE]: ['USD', 'EUR', 'BRL', 'SGD', 'CNY'],
  [PaymentChannel.USDT_TRC20]: ['USDT'],
  [PaymentChannel.PIX]: ['BRL'],
  [PaymentChannel.GRABPAY]: ['SGD', 'MYR', 'THB'],
  [PaymentChannel.WIRE]: ['USD', 'EUR', 'GBP', 'SGD', 'CNY', 'JPY'],
};

/** 渠道显示名称映射 */
export const CHANNEL_DISPLAY_NAMES: Record<PaymentChannel, string> = {
  [PaymentChannel.STRIPE]: 'Stripe 卡支付',
  [PaymentChannel.USDT_TRC20]: 'USDT TRC20',
  [PaymentChannel.PIX]: 'Pix 即时支付 (巴西)',
  [PaymentChannel.GRABPAY]: 'GrabPay 电子钱包',
  [PaymentChannel.WIRE]: '银行电汇',
};

// ============================================================
// 类型定义
// ============================================================

/** 创建支付的订单信息 */
export interface PaymentOrder {
  /** 用户 ID */
  userId: number;
  /** 订单号（业务侧生成） */
  orderNo: string;
  /** 支付金额 */
  amount: number;
  /** 货币代码 */
  currency: string;
  /** 支付描述 */
  description?: string;
  /** 回调通知 URL */
  returnUrl?: string;
  /** 取消支付 URL */
  cancelUrl?: string;
  /** 客户信息 */
  customerInfo?: CustomerInfo;
  /** 扩展元数据 */
  metadata?: Record<string, unknown>;
}

/** 客户信息 */
export interface CustomerInfo {
  /** 客户邮箱 */
  email?: string;
  /** 客户姓名 */
  name?: string;
  /** 客户电话 */
  phone?: string;
  /** IP 地址 */
  ip?: string;
  /** 国家代码 */
  countryCode?: string;
}

/** 创建支付结果 */
export interface PaymentResult {
  /** 是否成功 */
  success: boolean;
  /** 支付交易 ID（渠道侧） */
  paymentId: string;
  /** 业务订单号 */
  orderNo: string;
  /** 支付状态 */
  status: PaymentStatus;
  /** 支付金额 */
  amount: number;
  /** 货币 */
  currency: string;
  /** 支付渠道 */
  channel: PaymentChannel;
  /** 用户需跳转/操作的 URL（如 Stripe Checkout Session URL） */
  redirectUrl?: string;
  /** 二维码内容（如 Pix QR Code / USDT 充值地址） */
  qrCodeContent?: string;
  /** 二维码图片 URL（可选） */
  qrCodeImageUrl?: string;
  /** 汇款指引（Wire Transfer 使用） */
  wireInstructions?: WireInstructions;
  /** 授权 URL（GrabPay OAuth） */
  authorizeUrl?: string;
  /** 过期时间 */
  expiresAt?: Date;
  /** 错误信息（失败时） */
  errorMessage?: string;
  /** 错误代码 */
  errorCode?: string;
  /** 扩展数据 */
  rawResponse?: Record<string, unknown>;
}

/** 汇款指引信息 */
export interface WireInstructions {
  /** 收款银行名 */
  bankName: string;
  /** 收款账号 / IBAN */
  accountNumber: string;
  /** SWIFT 代码 */
  swiftCode?: string;
  /** IBAN 号码 */
  iban?: string;
  /** 银行地址 */
  bankAddress?: string;
  /** 收款人姓名 */
  beneficiaryName: string;
  /** 参考号 / 备注 */
  reference: string;
  /** 最小金额 */
  minAmount: number;
  /** 最大金额 */
  maxAmount: number;
  /** 说明文字 */
  instructions: string;
}

/** 退款结果 */
export interface RefundResult {
  /** 是否成功 */
  success: boolean;
  /** 原支付交易 ID */
  paymentId: string;
  /** 退款交易 ID */
  refundId: string;
  /** 退款金额 */
  amount: number;
  /** 货币 */
  currency: string;
  /** 退款状态 */
  status: 'succeeded' | 'pending' | 'failed' | 'cancelled';
  /** 退款原因 */
  reason?: string;
  /** 错误信息 */
  errorMessage?: string;
  /** 扩展数据 */
  rawResponse?: Record<string, unknown>;
}

/** Webhook 处理结果 */
export interface WebhookResult {
  /** 是否成功处理 */
  success: boolean;
  /** 事件类型 */
  eventType: string;
  /** 关联的支付交易 ID */
  paymentId: string;
  /** 更新后的支付状态 */
  status: PaymentStatus;
  /** 处理后的数据 */
  data?: Record<string, unknown>;
  /** 错误信息 */
  errorMessage?: string;
  /** 是否需要重试 */
  shouldRetry?: boolean;
}

// ============================================================
// 核心接口
// ============================================================

/**
 * 支付提供者统一接口
 * 所有支付渠道适配器必须实现此接口
 * 遵循策略模式，通过 StrategyFactory 动态选择具体实现
 */
export interface IPaymentProvider {
  /** 渠道标识 */
  readonly channel: PaymentChannel;

  /**
   * 创建支付
   * @param order 支付订单信息
   * @returns 支付结果（含跳转URL/二维码等）
   */
  createPayment(order: PaymentOrder): Promise<PaymentResult>;

  /**
   * 发起退款
   * @param paymentId 原支付交易 ID
   * @param amount 退款金额（不传则全额退款）
   * @param reason 退款原因
   * @returns 退款结果
   */
  refund(paymentId: string, amount?: number, reason?: string): Promise<RefundResult>;

  /**
   * 查询支付状态
   * @param paymentId 支付交易 ID
   * @returns 当前支付状态
   */
  queryStatus(paymentId: string): Promise<PaymentStatus>;

  /**
   * 处理 Webhook 回调
   * @param payload 回调原始数据
   * @param signature 签名字符串
   * @returns Webhook 处理结果
   */
  handleWebhook(payload: unknown, signature?: string): Promise<WebhookResult>;

  /**
   * 验证 Webhook 签名
   * @param payload 回调原始数据
   * @param signature 签名字符串
   * @returns 签名是否有效
   */
  validateWebhookSignature(payload: unknown, signature: string): boolean;

  /**
   * 获取渠道支持的货币列表
   * @returns 货币代码数组
   */
  getSupportedCurrencies(): string[];

  /**
   * 校验该渠道是否支持指定货币
   * @param currency 货币代码
   * @returns 是否支持
   */
  supportsCurrency(currency: string): boolean;

  /**
   * 获取 Logger 实例
   */
  getLogger(): Logger;
}
