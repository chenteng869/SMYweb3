import { Module, Global } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';

// 策略适配器
import { StrategyFactory } from './strategies/strategy.factory';
import { StripeAdapter } from './strategies/stripe.strategy';
import { UsdtTrc20Adapter } from './strategies/usdt-trc20.strategy';
import { PixAdapter } from './strategies/pix.strategy';
import { GrabPayAdapter } from './strategies/grabpay.strategy';
import { WireTransferAdapter } from './strategies/wire.strategy';

// Provider 工厂（新版支付服务使用）
import { PaymentProviderFactory } from './providers/provider.factory';
import { MockPaymentProvider } from './providers/mock.provider';
import { LegacyProviderRegistrar } from './providers/legacy-provider-registrar';

// 外部依赖
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Global()
@Module({
  imports: [
    // 启用定时任务调度器 (@Cron)
    ScheduleModule.forRoot(),
  ],
  controllers: [PaymentController],
  providers: [
    // 核心服务
    PaymentService,

    // 策略工厂（旧版）
    StrategyFactory,

    // Provider 工厂（新版）
    PaymentProviderFactory,

    // Mock 提供商（开发/测试环境）
    MockPaymentProvider,

    // 把 5 个真实策略适配器桥接注册进 PaymentProviderFactory
    LegacyProviderRegistrar,

    // 五种支付策略适配器
    StripeAdapter,
    UsdtTrc20Adapter,
    PixAdapter,
    GrabPayAdapter,
    WireTransferAdapter,

    // 公共服务
    PrismaService,
    AuditService,
  ],
  exports: [
    // 导出核心服务供其他模块注入使用
    PaymentService,
    StrategyFactory,
    PaymentProviderFactory,
  ],
})
export class PaymentGatewayModule {}
