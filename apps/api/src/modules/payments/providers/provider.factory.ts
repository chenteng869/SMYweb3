/**
 * Payment Provider 工厂类
 *
 * 管理所有支付提供商实例的注册、获取和默认选择
 * 使用工厂模式 + 服务定位器模式，支持动态注册和切换支付渠道
 *
 * 使用方式：
 * 1. 在 Module 中通过 constructor 注入此工厂
 * 2. 在 onModuleInit 中注册所有可用的提供商
 * 3. 通过 factory.get('stripe') 获取指定提供商
 * 4. 或使用 factory.getDefault() 获取默认提供商
 *
 * 示例：
 * ```typescript
 * @Injectable()
 * export class PaymentService {
 *   constructor(private readonly factory: PaymentProviderFactory) {}
 *
 *   async createPayment(input: PaymentOrderInput) {
 *     const provider = this.factory.getDefault();
 *     return provider.createOrder(input);
 *   }
 * }
 * ```
 */

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PaymentProvider } from './payment-provider.interface';

@Injectable()
export class PaymentProviderFactory implements OnModuleInit {
  private readonly logger = new Logger(PaymentProviderFactory.name);

  /**
   * 已注册的支付提供商映射表
   * key: 提供商名称 (如 'stripe', 'mock', 'usdt')
   * value: PaymentProvider 实例
   */
  private providers: Map<string, PaymentProvider> = new Map();

  /**
   * 模块初始化时自动调用
   * 可在此处记录已注册的提供商信息
   */
  onModuleInit(): void {
    if (this.providers.size > 0) {
      this.logger.log(
        `PaymentProviderFactory 初始化完成，已注册 ${this.providers.size} 个支付提供商: [${Array.from(this.providers.keys()).join(', ')}]`
      );
    } else {
      this.logger.warn(
        'PaymentProviderFactory 初始化完成，但未注册任何支付提供商！请确保在模块中正确注册。'
      );
    }
  }

  /**
   * 注册支付提供商
   *
   * @param provider 要注册的 PaymentProvider 实例
   * @throws 如果已存在同名提供者，会覆盖并发出警告
   *
   * 示例：
   * ```typescript
   * this.factory.register(new StripePaymentProvider(config));
   * this.factory.register(new MockPaymentProvider());
   * ```
   */
  register(provider: PaymentProvider): void {
    const existing = this.providers.get(provider.name);

    if (existing) {
      this.logger.warn(
        `⚠️  覆盖已存在的支付提供商: "${provider.name}" → ${provider.constructor.name}`
      );
    }

    this.providers.set(provider.name, provider);

    this.logger.debug(`✅ 注册支付提供商: "${provider.name}" (${provider.constructor.name})`);
  }

  /**
   * 根据名称获取支付提供商
   *
   * @param name 提供商名称（如 'stripe', 'mock', 'usdt'）
   * @returns 对应的 PaymentProvider 实例
   * @throws Error 如果未找到指定的提供商
   *
   * 示例：
   * ```typescript
   * const stripe = this.factory.get('stripe');
   * const result = await stripe.createOrder(input);
   * ```
   */
  get(name: string): PaymentProvider {
    const provider = this.providers.get(name);

    if (!provider) {
      const available = Array.from(this.providers.keys());
      throw new Error(
        `❌ 未找到支付提供商: "${name}"。可用提供商: [${available.join(', ') || '无'}]`
      );
    }

    return provider;
  }

  /**
   * 获取默认支付提供商
   *
   * 默认提供商通过环境变量 DEFAULT_PAYMENT_PROVIDER 配置
   * 如果未配置，默认使用 'mock'
   *
   * @returns 默认的 PaymentProvider 实例
   * @throws Error 如果默认提供商未注册
   */
  getDefault(): PaymentProvider {
    const defaultName = process.env.DEFAULT_PAYMENT_PROVIDER || 'mock';

    return this.get(defaultName);
  }

  /**
   * 获取所有已注册的提供商名称列表
   *
   * @returns 提供商名称数组（如 ['stripe', 'mock', 'usdt']）
   */
  getAvailable(): string[] {
    return Array.from(this.providers.keys());
  }

  /**
   * 检查指定名称的提供商是否已注册
   *
   * @param name 提供商名称
   * @returns 是否已注册
   */
  has(name: string): boolean {
    return this.providers.has(name);
  }

  /**
   * 获取已注册的提供商总数
   *
   * @returns 数量
   */
  getCount(): number {
    return this.providers.size;
  }

  /**
   * 移除指定名称的提供商（谨慎使用！）
   *
   * @param name 要移除的提供商名称
   * @returns 是否成功移除
   */
  remove(name: string): boolean {
    const removed = this.providers.delete(name);

    if (removed) {
      this.logger.warn(`🗑️  已移除支付提供商: "${name}"`);
    }

    return removed;
  }

  /**
   * 清空所有已注册的提供商（仅用于测试！生产环境禁止调用）
   *
   * @internal 仅用于单元测试
   */
  clearAll(): void {
    const count = this.providers.size;
    this.providers.clear();

    if (count > 0) {
      this.logger.warn(`🗑️  已清空所有 ${count} 个支付提供商（仅限测试环境）`);
    }
  }
}
