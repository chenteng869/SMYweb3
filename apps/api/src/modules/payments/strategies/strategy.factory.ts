/**
 * 支付策略工厂 (Strategy Factory)
 * 根据 PaymentChannel 返回对应的 IPaymentProvider 实现
 * 支持动态注册新渠道
 */

import { Injectable, Logger } from '@nestjs/common';
import { IPaymentProvider, PaymentChannel } from '../interfaces/payment-provider.interface';
import { StripeAdapter } from './stripe.strategy';
import { UsdtTrc20Adapter } from './usdt-trc20.strategy';
import { PixAdapter } from './pix.strategy';
import { GrabPayAdapter } from './grabpay.strategy';
import { WireTransferAdapter } from './wire.strategy';

@Injectable()
export class StrategyFactory {
  private readonly logger = new Logger(StrategyFactory.name);

  /** 已注册的策略映射 */
  private strategies: Map<PaymentChannel, IPaymentProvider> = new Map();

  constructor(
    private readonly stripeAdapter: StripeAdapter,
    private readonly usdtTrc20Adapter: UsdtTrc20Adapter,
    private readonly pixAdapter: PixAdapter,
    private readonly grabPayAdapter: GrabPayAdapter,
    private readonly wireTransferAdapter: WireTransferAdapter
  ) {
    // 注册所有内置策略
    this.register(PaymentChannel.STRIPE, stripeAdapter);
    this.register(PaymentChannel.USDT_TRC20, usdtTrc20Adapter);
    this.register(PaymentChannel.PIX, pixAdapter);
    this.register(PaymentChannel.GRABPAY, grabPayAdapter);
    this.register(PaymentChannel.WIRE, wireTransferAdapter);

    this.logger.log(`策略工厂初始化完成，已注册 ${this.strategies.size} 个支付渠道`);
  }

  /**
   * 注册支付策略
   * @param channel 渠道类型
   * @param strategy 策略实现
   */
  register(channel: PaymentChannel, strategy: IPaymentProvider): void {
    if (this.strategies.has(channel)) {
      this.logger.warn(`渠道 ${channel} 已存在，将覆盖原有策略`);
    }
    this.strategies.set(channel, strategy);
    this.logger.debug(`已注册渠道: ${channel}`);
  }

  /**
   * 根据渠道获取对应策略
   * @param channel 渠道类型
   * @returns 支付提供者实例
   * @throws 如果渠道未注册则抛出错误
   */
  getStrategy(channel: PaymentChannel): IPaymentProvider {
    const strategy = this.strategies.get(channel);
    if (!strategy) {
      throw new Error(`未找到支付渠道: ${channel}，请确认该渠道已在 StrategyFactory 中注册`);
    }
    return strategy;
  }

  /**
   * 检查渠道是否已注册
   */
  hasStrategy(channel: PaymentChannel): boolean {
    return this.strategies.has(channel);
  }

  /**
   * 获取所有已注册的渠道列表
   */
  getRegisteredChannels(): PaymentChannel[] {
    return Array.from(this.strategies.keys());
  }

  /**
   * 获取所有已注册策略（用于遍历等场景）
   */
  getAllStrategies(): Map<PaymentChannel, IPaymentProvider> {
    return new Map(this.strategies);
  }

  /**
   * 动态注销某渠道（测试或维护时使用）
   */
  unregister(channel: PaymentChannel): boolean {
    return this.strategies.delete(channel);
  }
}
