import { Injectable, Logger } from '@nestjs/common';
import { BaseProviderFactory } from '../../../common/providers/base-provider.factory';
import { SmsProvider } from './sms-provider.interface';
import { AliyunSmsProvider } from './aliyun-sms.provider';
import { MockSmsProvider } from './mock-sms.provider';

/**
 * SMS Provider 工厂
 *
 * 继承 BaseProviderFactory，提供 SMS 渠道的统一管理
 * 根据 SMS_PROVIDER 环境变量选择默认 Provider（默认 "aliyun"）
 */
@Injectable()
export class SmsProviderFactory extends BaseProviderFactory<SmsProvider> {
  private readonly logger = new Logger(SmsProviderFactory.name);
  private defaultName: string;

  constructor(
    private readonly aliyunProvider: AliyunSmsProvider,
    private readonly mockProvider: MockSmsProvider
  ) {
    super();

    // 注册内置 Provider
    this.register('aliyun', aliyunProvider);
    this.register('mock', mockProvider);

    // 根据环境变量确定默认 Provider
    this.defaultName = process.env.SMS_PROVIDER || 'aliyun';

    this.logger.log(
      `[SmsProviderFactory] 初始化完成 | default=${this.defaultName} | available=[${this.getAvailable().join(', ')}]`
    );
  }

  /**
   * 获取默认 SMS Provider
   */
  getDefault(): SmsProvider {
    return super.getDefault('SMS_PROVIDER', 'aliyun');
  }
}
