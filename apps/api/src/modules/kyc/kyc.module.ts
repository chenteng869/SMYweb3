import { Module, Global } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';

// KYC 核心
import { KycController } from './kyc.controller';
import { KycService } from './kyc.service';

// Sumsub SDK 封装
import { SumsubClient } from './sumsub/sumsub.client';
import { SumsubWebhookService } from './sumsub/sumsub.webhook.service';

// AML 引擎
import { AmlScreeningService } from './aml/aml-screening.service';
import { RiskCalculatorService } from './aml/risk-calculator.service';
import { SanctionsListService } from './aml/sanctions-list.service';

// 基础依赖
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/services/redis.service';

@Global()
@Module({
  imports: [ConfigModule],
  controllers: [KycController],
  providers: [
    // Prisma 数据库服务
    PrismaService,

    // Sumsub SDK 封装层
    SumsubClient,
    SumsubWebhookService,

    // AML/CFT 合规引擎
    AmlScreeningService,
    RiskCalculatorService,
    SanctionsListService,

    // KYC 业务核心
    KycService,

    // 可选: Redis 缓存 (AML 结果缓存)
    RedisService,
  ],
  exports: [
    KycService,
    SumsubClient,
    SumsubWebhookService,
    AmlScreeningService,
    RiskCalculatorService,
    SanctionsListService,
  ],
})
export class KycModule {}
