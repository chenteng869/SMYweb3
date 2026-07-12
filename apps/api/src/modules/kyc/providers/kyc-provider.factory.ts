import { Injectable, Logger } from '@nestjs/common';
import { BaseProviderFactory } from '../../../common/providers/base-provider.factory';
import { KycProvider } from './kyc-provider.interface';
import { SumsubKycProvider } from './sumsub-kyc.provider';
import { ManualKycProvider } from './manual-kyc.provider';

/**
 * KYC Provider 工厂
 *
 * 继承 BaseProviderFactory，提供 KYC 渠道的统一管理
 * 根据 KYC_PROVIDER 环境变量选择默认 Provider（默认 "manual"）
 */
@Injectable()
export class KycProviderFactory extends BaseProviderFactory<KycProvider> {
  private readonly logger = new Logger(KycProviderFactory.name);

  constructor(
    private readonly sumsubProvider: SumsubKycProvider,
    private readonly manualProvider: ManualKycProvider
  ) {
    super();

    // 注册内置 Provider
    this.register('sumsub', sumsubProvider);
    this.register('manual', manualProvider);

    const defaultName = process.env.KYC_PROVIDER || 'manual';

    this.logger.log(
      `[KycProviderFactory] 初始化完成 | default=${defaultName} | available=[${this.getAvailable().join(', ')}]`
    );
  }

  /**
   * 获取默认 KYC Provider
   */
  getDefault(): KycProvider {
    return super.getDefault('KYC_PROVIDER', 'manual');
  }
}
