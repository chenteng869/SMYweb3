/**
 * Payment Provider 接口定义
 * 账本支付重构 - 统一支付提供商抽象层
 * 用于替代原有的 IPaymentProvider 接口，支持字符串金额避免精度丢失
 */

// ============================================================
// 类型定义
// ============================================================

/** 创建支付订单的输入参数 */
export interface PaymentOrderInput {
  /** 业务订单号 */
  orderNo: string;
  /** 支付金额（字符串形式，避免浮点精度问题） */
  amount: string;
  /** 货币代码（如 USD, USDT, BRL） */
  currency: string;
  /** 订单标题/描述 */
  subject: string;
  /** 异步通知回调 URL */
  notifyUrl: string;
  /** 同步跳转返回 URL（可选） */
  returnUrl?: string;
  /** 用户 ID（可选） */
  userId?: number;
  /** 扩展元数据 */
  metadata?: Record<string, any>;
}

/** 创建支付订单的结果 */
export interface PaymentOrderResult {
  /** 提供商侧订单号 */
  providerOrderId: string;
  /** 前端跳转支付 URL（如 Stripe Checkout Session URL） */
  paymentUrl?: string;
  /** 二维码内容（如 Pix QR Code / USDT 地址） */
  qrCode?: string;
  /** 扩展元数据 */
  metadata?: Record<string, any>;
}

/** Webhook 事件数据 */
export interface WebhookEvent {
  /** 业务订单号 */
  orderNo: string;
  /** 提供商侧订单号 */
  providerOrderId: string;
  /** 支付状态 */
  status: 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED' | 'PARTIAL_REFUND';
  /** 实际支付金额（可选） */
  paidAmount?: string;
  /** 原始 Webhook payload */
  rawPayload?: any;
}

/** 退款结果 */
export interface RefundResult {
  /** 是否成功 */
  success: boolean;
  /** 退款交易 ID（可选） */
  refundId?: string;
}

/** 查询订单结果 */
export interface QueryOrderResult {
  /** 当前状态 */
  status: string;
  /** 已支付金额（可选） */
  paidAmount?: string;
}

// ============================================================
// 核心接口
// ============================================================

/**
 * 支付提供商统一接口
 * 所有支付渠道（Stripe、USDT、Pix、Mock 等）必须实现此接口
 * 设计原则：
 * - 使用字符串存储金额，避免浮点精度问题
 * - 支持幂等性操作
 * - 统一 Webhook 处理流程
 * - 生产环境安全检查
 */
export interface PaymentProvider {
  /**
   * 提供商名称标识
   * 如 "stripe" | "mock" | "usdt" | "pix" | "wire"
   */
  readonly name: string;

  /**
   * 创建支付订单
   * @param input 支付订单输入参数
   * @returns 支付订单结果（含跳转URL或二维码）
   */
  createOrder(input: PaymentOrderInput): Promise<PaymentOrderResult>;

  /**
   * 验证 Webhook 签名/来源合法性
   * @param headers HTTP 请求头（含签名信息）
   * @param body 原始请求体
   * @returns 是否通过验证
   */
  verifyWebhook(headers: Record<string, string>, body: unknown): boolean;

  /**
   * 解析 Webhook 事件
   * @param body 已验证的 Webhook 请求体
   * @returns 标准化的 Webhook 事件
   */
  parseWebhook(body: unknown): WebhookEvent;

  /**
   * 发起退款
   * @param orderNo 业务订单号
   * @param reason 退款原因（可选）
   * @returns 退款结果
   */
  refund(orderNo: string, reason?: string): Promise<RefundResult>;

  /**
   * 查询订单状态
   * @param orderNo 业务订单号
   * @returns 订单查询结果
   */
  queryOrder(orderNo: string): Promise<QueryOrderResult>;
}
