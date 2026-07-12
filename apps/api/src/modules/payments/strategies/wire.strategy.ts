/**
 * 银行电汇 (Wire Transfer) 策略适配器
 * 实现国际汇款/银行转账的统一接口
 * 生成电汇指引，支持人工审核和对账
 * 支持多币种: USD, EUR, GBP, SGD, CNY, JPY
 */

import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';
import {
  IPaymentProvider,
  PaymentChannel,
  PaymentStatus,
  PaymentOrder,
  PaymentResult,
  RefundResult,
  WebhookResult,
  WireInstructions,
  SUPPORTED_CURRENCIES,
} from '../interfaces/payment-provider.interface';

/** 电汇配置 */
interface WireConfig {
  bankName: string;
  iban: string;
  swiftCode: string;
  accountNumber: string;
  beneficiaryName: string;
  bankAddress: string;
  intermediaryBankName?: string;
  intermediarySwiftCode?: string;
  intermediaryAccount?: string;
}

@Injectable()
export class WireTransferAdapter implements IPaymentProvider {
  readonly channel = PaymentChannel.WIRE;

  private readonly logger = new Logger(WireTransferAdapter.name);
  private config: WireConfig;

  /** 最小金额 (USD equivalent) */
  private static readonly MIN_AMOUNT = 10;
  /** 最大金额 (USD equivalent) */
  private static readonly MAX_AMOUNT = 10000000;
  /** 默认有效期（天） */
  private static readonly DEFAULT_EXPIRY_DAYS = 7;

  constructor() {
    this.config = {
      bankName: process.env.WIRE_BANK_NAME || 'WOPC BANK LTD',
      iban: process.env.WIRE_IBAN || '',
      swiftCode: process.env.WIRE_SWIFT || '',
      accountNumber: process.env.WIRE_ACCOUNT_NUMBER || '',
      beneficiaryName: process.env.WIRE_BENEFICIARY_NAME || 'WOPC ENTERPRISE LIMITED',
      bankAddress: process.env.WIRE_BANK_ADDRESS || '',
      intermediaryBankName: process.env.WIRE_INTERMEDIARY_BANK_NAME,
      intermediarySwiftCode: process.env.WIRE_INTERMEDIARY_SWIFT,
      intermediaryAccount: process.env.WIRE_INTERMEDIARY_ACCOUNT,
    };

    this.logger.log(
      `Wire Transfer 适配器初始化完成 [bank=${this.config.bankName}, mode=${this.isMockMode() ? 'MOCK' : 'LIVE'}]`
    );
  }

  isMockMode(): boolean {
    return process.env.PAYMENT_MODE === 'mock';
  }

  getSupportedCurrencies(): string[] {
    return SUPPORTED_CURRENCIES[PaymentChannel.WIRE];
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
   * 创建电汇支付
   * 生成完整的银行汇款指引信息
   */
  async createPayment(order: PaymentOrder): Promise<PaymentResult> {
    try {
      // Mock 模式
      if (this.isMockMode()) {
        return this.createMockPaymentResult(order);
      }

      // 货币校验
      if (!this.supportsCurrency(order.currency)) {
        throw new Error(`Wire Transfer 不支持货币: ${order.currency}`);
      }

      // 金额校验
      if (order.amount < WireTransferAdapter.MIN_AMOUNT) {
        throw new Error(`最低汇款金额 $${WireTransferAdapter.MIN_AMOUNT} USD (或等值)`);
      }
      if (order.amount > WireTransferAdapter.MAX_AMOUNT) {
        throw new Error(`最大汇款金额 $${WireTransferAdapter.MAX_AMOUNT} USD (或等值)`);
      }

      // IBAN 校验（如果提供了 IBAN）
      if (this.config.iban && !this.validateIban(this.config.iban)) {
        this.logger.warn(`配置的 IBAN 格式可能不正确: ${this.config.iban}`);
      }

      // 生成唯一参考号
      const reference = this.generateWireReference(order.orderNo);

      // 生成完整汇款说明
      const wireInstructions = this.generateWireInstructions(order, reference);

      this.logger.log(
        `Wire Transfer 指引已生成: order=${order.orderNo}, reference=${reference}, amount=${order.amount} ${order.currency}`
      );

      return {
        success: true,
        paymentId: reference, // 用参考号作为支付 ID
        orderNo: order.orderNo,
        status: PaymentStatus.PENDING,
        amount: order.amount,
        currency: order.currency.toUpperCase(),
        channel: PaymentChannel.WIRE,
        wireInstructions,
        expiresAt: new Date(
          Date.now() + WireTransferAdapter.DEFAULT_EXPIRY_DAYS * 24 * 60 * 60 * 1000
        ),
        rawResponse: {
          reference,
          bankDetails: {
            bankName: this.config.bankName,
            iban: this.config.iban,
            swiftCode: this.config.swiftCode,
            accountNumber: this.config.accountNumber,
          },
        } as Record<string, unknown>,
      };
    } catch (error) {
      return this.handleError(error, order.orderNo);
    }
  }

  /**
   * 电汇不支持自动退款
   * 需人工处理后手动退回原账户
   */
  async refund(paymentId: string, amount?: number, reason?: string): Promise<RefundResult> {
    this.logger.warn(
      `Wire Transfer 不支持自动退款: ref=${paymentId}, amount=${amount}, reason=${reason}. 需人工处理。`
    );

    return {
      success: false,
      paymentId,
      refundId: `wire_refund_pending_${Date.now()}`,
      amount: amount ?? 0,
      currency: 'USD',
      status: 'failed',
      errorMessage: '银行电汇不支持自动退款。如需退款请联系客服并提供收款账户信息。',
      reason,
    };
  }

  /**
   * 查询电汇状态
   * 电汇状态依赖人工审核或对账系统更新
   */
  async queryStatus(paymentId: string): Promise<PaymentStatus> {
    try {
      if (this.isMockMode()) {
        return PaymentStatus.COMPLETED;
      }

      // paymentId 为参考号，实际状态需从数据库查询
      // 这里返回 PENDING 表示等待人工确认
      this.logger.debug(`查询 Wire Transfer 状态: reference=${paymentId} (需人工对账)`);
      return PaymentStatus.PENDING;
    } catch (error) {
      this.logger.warn(`查询 Wire Transfer 状态异常: ref=${paymentId}`);
      return PaymentStatus.FAILED;
    }
  }

  /**
   * 处理电汇 Webhook / 人工审核回调
   * 由运营人员在后台审核后触发
   */
  async handleWebhook(payload: unknown, signature?: string): Promise<WebhookResult> {
    try {
      const data =
        typeof payload === 'string' ? JSON.parse(payload) : (payload as Record<string, unknown>);

      // 简单签名校验
      if (signature && !this.validateWebhookSignature(payload, signature)) {
        return {
          success: false,
          eventType: 'signature.invalid',
          paymentId: '',
          status: PaymentStatus.FAILED,
          errorMessage: 'Wire Transfer 回调签名无效',
        };
      }

      const action = data.action as string; // approve | reject | reconcile
      const reference = data.reference as string;
      const operatorId = data.operatorId as string;
      const notes = data.notes as string;

      this.logger.log(
        `[Wire Webhook] action=${action}, reference=${reference}, operator=${operatorId}, notes=${notes}`
      );

      let status = PaymentStatus.PENDING;
      let eventType = '';

      switch (action) {
        case 'approve':
        case 'manual.approved':
          status = PaymentStatus.COMPLETED;
          eventType = 'manual.approved';
          break;
        case 'reject':
        case 'manual.rejected':
          status = PaymentStatus.FAILED;
          eventType = 'manual.rejected';
          break;
        case 'reconcile.matched':
          status = PaymentStatus.COMPLETED;
          eventType = 'reconciliation.matched';
          break;
        case 'reconcile.mismatch':
          status = PaymentStatus.FAILED;
          eventType = 'reconciliation.mismatch';
          break;
        default:
          eventType = `wire.${action}`;
      }

      return {
        success: true,
        eventType,
        paymentId: reference,
        status,
        data: data as Record<string, unknown>,
      };
    } catch (error) {
      return {
        success: false,
        eventType: 'parse.error',
        paymentId: '',
        status: PaymentStatus.FAILED,
        errorMessage: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /**
   * 验证回调签名
   * 电汇回调通常由内部系统触发，使用 HMAC-SHA256 签名验证
   */
  validateWebhookSignature(payload: unknown, signature: string): boolean {
    if (!signature) {
      this.logger.warn('[validateWebhookSignature] 缺少签名参数');
      return false;
    }

    const webhookSecret = process.env.WIRE_WEBHOOK_SECRET || '';
    // 默认密钥说明未配置，给出明确警告
    if (!webhookSecret || webhookSecret === 'wire_webhook_secret_change_me') {
      this.logger.warn(
        '[validateWebhookSignature] 未配置 WIRE_WEBHOOK_SECRET 或使用默认值，签名验证不可靠（生产环境必须配置）'
      );
      return signature.length >= 16; // 基本长度校验作为最低限度保护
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
          `[validateWebhookSignature] Wire Transfer签名不匹配! expected=${expectedSig.substring(0, 16)}..., got=${signature.substring(0, 16)}...`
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
  // Wire Transfer 特有方法
  // ============================================================

  /**
   * 校验 IBAN 格式
   * 基于 ISO 13616 标准（简化版校验）
   */
  validateIban(iban: string): boolean {
    // 移除空格并转大写
    const cleanIban = iban.replace(/\s/g, '').toUpperCase();

    // 基本长度校验（不同国家 IBAN 长度不同，最小 15 位，最大 34 位）
    if (cleanIban.length < 15 || cleanIban.length > 34) {
      return false;
    }

    // 必须以两位国家代码开头 + 两位校验码
    if (!/^[A-Z]{2}[0-9]{2}[A-Z0-9]+$/.test(cleanIban)) {
      return false;
    }

    // Modulo-97 校验（ISO 7064）
    try {
      const rearranged = cleanIban.slice(4) + cleanIban.slice(0, 4);
      let numericStr = '';
      for (const char of rearranged) {
        numericStr += char >= 'A' && char <= 'Z' ? String(char.charCodeAt(0) - 55) : char;
      }
      return BigInt(numericStr) % BigInt(97) === BigInt(1);
    } catch {
      return false;
    }
  }

  /**
   * 生成完整的电汇指引信息
   */
  generateWireInstructions(order: PaymentOrder, reference: string): WireInstructions {
    return {
      bankName: this.config.bankName,
      accountNumber: this.config.iban || this.config.accountNumber,
      swiftCode: this.config.swiftCode,
      iban: this.config.iban || undefined,
      bankAddress: this.config.bankAddress || undefined,
      beneficiaryName: this.config.beneficiaryName,
      reference,
      minAmount: WireTransferAdapter.MIN_AMOUNT,
      maxAmount: WireTransferAdapter.MAX_AMOUNT,
      instructions: this.buildInstructionText(order, reference),
    };
  }

  // ============================================================
  // 内部方法
  // ============================================================

  /**
   * 生成唯一参考号
   * 格式: WIRE-YYYYMMDD-XXXXXXXX
   */
  private generateWireReference(orderNo: string): string {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const random = Math.random().toString(36).slice(2, 10).toUpperCase();
    return `WIRE-${dateStr}-${random}`;
  }

  /**
   * 构建汇款说明文字
   */
  private buildInstructionText(order: PaymentOrder, reference: string): string {
    const lines: string[] = [
      `=== 银行电汇指引 ===`,
      ``,
      `【重要】请在汇款备注/附言中填写以下参考号:`,
      `  ${reference}`,
      ``,
      `【收款方信息】`,
      `  收款银行: ${this.config.bankName}`,
      `  SWIFT/BIC: ${this.config.swiftCode}`,
    ];

    if (this.config.iban) {
      lines.push(`  IBAN: ${this.config.iban}`);
    }
    if (this.config.accountNumber) {
      lines.push(`  账户号码: ${this.config.accountNumber}`);
    }

    lines.push(
      `  收款人: ${this.config.beneficiaryName}`,
      `  汇款金额: ${order.amount.toFixed(2)} ${order.currency.toUpperCase()}`
    );

    if (this.config.bankAddress) {
      lines.push(`  银行地址: ${this.config.bankAddress}`);
    }

    if (this.config.intermediaryBankName) {
      lines.push(
        ``,
        `【中转银行信息（如需要）】`,
        `  中转银行: ${this.config.intermediaryBankName}`,
        `  中转 SWIFT: ${this.config.intermediarySwiftCode || 'N/A'}`
      );
    }

    lines.push(
      ``,
      `【注意事项】`,
      `  1. 请务必在汇款时填写参考号 "${reference}" 以便我们识别您的付款`,
      `  2. 汇款手续费由付款方承担`,
      `  3. 到账时间通常为 1-5 个工作日`,
      `  4. 此汇款指引有效期 ${WireTransferAdapter.DEFAULT_EXPIRY_DAYS} 天`,
      `  5. 如有任何问题请联系客服`
    );

    return lines.join('\n');
  }

  private handleError(error: unknown, orderNo: string): PaymentResult {
    const errMsg = error instanceof Error ? error.message : String(error);
    this.logger.error(`Wire Transfer 创建失败: order=${orderNo}, error=${errMsg}`);
    return {
      success: false,
      paymentId: '',
      orderNo,
      status: PaymentStatus.FAILED,
      amount: 0,
      currency: 'USD',
      channel: PaymentChannel.WIRE,
      errorMessage: errMsg,
      errorCode: 'WIRE_CREATE_ERROR',
    };
  }

  private createMockPaymentResult(order: PaymentOrder): PaymentResult {
    const mockRef = `WIRE-MOCK-${order.orderNo}-${Date.now()}`;
    this.logger.log(`[MOCK] 创建模拟 Wire Transfer: ref=${mockRef}`);

    return {
      success: true,
      paymentId: mockRef,
      orderNo: order.orderNo,
      status: PaymentStatus.COMPLETED,
      amount: order.amount,
      currency: order.currency.toUpperCase(),
      channel: PaymentChannel.WIRE,
      wireInstructions: this.generateWireInstructions(order, mockRef),
      rawResponse: { mock: true },
    };
  }
}
