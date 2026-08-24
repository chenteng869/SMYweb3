import { Injectable, Logger } from '@nestjs/common';
import { SmsProvider, SmsSendResult, SmsVerifyResult } from './sms-provider.interface';

/**
 * Mock SMS 提供者（仅用于开发和测试）
 *
 * sendCode: 将验证码打印到 console.log（固定码 123456）
 * **生产环境保护**: NODE_ENV === 'production' 时抛出错误
 */
@Injectable()
export class MockSmsProvider implements SmsProvider {
  readonly name = 'mock';
  private readonly logger = new Logger(MockSmsProvider.name);

  constructor() {
    this.checkProductionSafety();
    this.logger.warn('[MockSmsProvider] 初始化完成 — 验证码将打印到控制台（不发送真实短信）');
  }

  /**
   * 发送验证码（打印到控制台）
   */
  async sendCode(phone: string, code: string): Promise<SmsSendResult> {
    this.checkProductionSafety();

    this.logger.warn(`╔══════════════════════════════════════════════════╗`);
    this.logger.warn(`║  [SMS-MOCK] 验证码已生成（未发送真实短信）       ║`);
    this.logger.warn(`║  📱 手机号: ${phone.padEnd(38)}║`);
    this.logger.warn(`║  🔢 验证码: ${code.padEnd(38)}║`);
    this.logger.warn(`╚══════════════════════════════════════════════════╝`);

    return {
      success: true,
      messageId: `mock_${Date.now()}`,
      provider: this.name,
      cost: 0,
    };
  }

  /**
   * 发送模板短信（打印到控制台）
   */
  async sendMessage(
    phone: string,
    _templateCode: string,
    params: Record<string, string>
  ): Promise<SmsSendResult> {
    this.checkProductionSafety();

    this.logger.warn(
      `[SMS-Mock] sendMessage() | phone=${phone} | params=${JSON.stringify(params)}`
    );

    return {
      success: true,
      messageId: `mock_${Date.now()}`,
      provider: this.name,
      cost: 0,
    };
  }

  /**
   * 验证验证码（Mock 模式下固定返回 123456 有效）
   */
  async verifyCode(_phone: string, code: string): Promise<SmsVerifyResult> {
    return {
      valid: code === '123456',
      attempts: 3,
    };
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<boolean> {
    return true;
  }

  // ==================== 私有方法 ====================

  /**
   * 生产环境保护检查
   * NODE_ENV === 'production' 时禁止使用
   */
  private checkProductionSafety(): void {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        '生产环境禁止使用 Mock SMS Provider。请配置真实的短信服务（如 AliyunSmsProvider）。'
      );
    }
  }
}
