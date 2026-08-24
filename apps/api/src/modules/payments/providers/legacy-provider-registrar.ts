/**
 * 把 5 个真实策略适配器（strategies/*.strategy.ts）通过 LegacyStrategyBridge
 * 注册进 PaymentProviderFactory —— 修复"无论怎么配密钥，支付网关行为都不变"的问题。
 *
 * 注册后：
 * - DEFAULT_PAYMENT_PROVIDER=stripe（或 usdt/pix/grabpay/wire）可以切换全局默认渠道；
 * - PaymentService 按订单的 paymentMethod 字段逐单选择渠道时，这几个名字才真正可用。
 */

import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PaymentProviderFactory } from './provider.factory';
import { LegacyStrategyBridge } from './legacy-strategy-bridge';
import { StripeAdapter } from '../strategies/stripe.strategy';
import { UsdtTrc20Adapter } from '../strategies/usdt-trc20.strategy';
import { PixAdapter } from '../strategies/pix.strategy';
import { GrabPayAdapter } from '../strategies/grabpay.strategy';
import { WireTransferAdapter } from '../strategies/wire.strategy';

@Injectable()
export class LegacyProviderRegistrar implements OnModuleInit {
  private readonly logger = new Logger(LegacyProviderRegistrar.name);

  constructor(
    private readonly factory: PaymentProviderFactory,
    private readonly stripeAdapter: StripeAdapter,
    private readonly usdtTrc20Adapter: UsdtTrc20Adapter,
    private readonly pixAdapter: PixAdapter,
    private readonly grabPayAdapter: GrabPayAdapter,
    private readonly wireTransferAdapter: WireTransferAdapter
  ) {}

  onModuleInit(): void {
    this.factory.register(
      new LegacyStrategyBridge(this.stripeAdapter, 'stripe', 'stripe-signature')
    );
    this.factory.register(new LegacyStrategyBridge(this.usdtTrc20Adapter, 'usdt', 'x-signature'));
    this.factory.register(new LegacyStrategyBridge(this.pixAdapter, 'pix', 'x-asaas-access-token'));
    this.factory.register(
      new LegacyStrategyBridge(this.grabPayAdapter, 'grabpay', 'x-grabpay-signature')
    );
    this.factory.register(new LegacyStrategyBridge(this.wireTransferAdapter, 'wire'));

    this.logger.log(
      '5 个真实支付渠道适配器（stripe/usdt/pix/grabpay/wire）已接入 PaymentProviderFactory'
    );
  }
}
