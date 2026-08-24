import { Module, MiddlewareConsumer, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { EventEmitterModule } from '@nestjs/event-emitter';
import { AuthModule } from './modules/auth/auth.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { IpGuard } from './common/guards/ip.guard';
import { ApiKeyGuard } from './common/guards/api-key.guard';
import { RateLimitMiddleware } from './common/middleware/rate-limit.middleware';
import { DashboardModule } from './modules/dashboard/dashboard.module';
import { UsersModule } from './modules/users/users.module';
import { CompaniesModule } from './modules/companies/companies.module';
import { BanksModule } from './modules/banks/banks.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { PaymentGatewayModule } from './modules/payments/payment.module';
import { TaxModule } from './modules/tax/tax.module';
import { LegalModule } from './modules/legal/legal.module';
import { AiModule } from './modules/ai/ai.module';
import { VideosModule } from './modules/videos/videos.module';
import { MediaModule } from './modules/media/media.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { DlcModule } from './modules/dlc/dlc.module';
import { DvsfModule } from './modules/dvsf/dvsf.module';
import { OrdersModule } from './modules/orders/orders.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { DidModule } from './modules/did/did.module';
import { SystemModule } from './modules/system/system.module';
import { OpenClawModule } from './modules/openclaw/openclaw.module';
import { N8nModule } from './modules/n8n/n8n.module';
import { AiModelsModule } from './modules/ai-models/ai-models.module';
import { BpmModule } from './modules/bpm/bpm.module';
import { LiveModule } from './modules/live/live.module';
import { AcquisitionModule } from './modules/acquisition/acquisition.module';
import { AiTvModule } from './modules/ai-tv/ai-tv.module';
import { RegistrationModule } from './modules/registration/registration.module';
import { WalletsModule } from './modules/wallets/wallets.module';
import { KycModule } from './modules/kyc/kyc.module';
import { SbtModule } from './modules/sbt/sbt.module';
import { PlatformAccessModule } from './modules/platform-access/platform-access.module';
import { EvidenceModule } from './modules/evidence/evidence.module';
import { SignatureModule } from './modules/signature/signature.module';
import { N8nIntegrationModule } from './modules/n8n-integration/n8n.module';
import { BlockchainModule } from './modules/blockchain/blockchain.module';
import { AiCardModule } from './modules/ai-card/ai-card.module';
import { MyCardsModule } from './modules/my-cards/my-cards.module';
import { DiscoverModule } from './modules/discover/discover.module';
import { ServicesCatalogModule } from './modules/services-catalog/services-catalog.module';
import { VmosModule } from './modules/vmos/vmos.module';
import { SmsModule } from './modules/sms/sms.module';
import { TtsModule } from './modules/tts/tts.module';
import { FilesModule } from './modules/files/files.module';
import { PrismaService } from './common/prisma.service';
import { AuditService } from './common/audit.service';
import { ConfigValidationService } from './common/config-validation.service';
import { SecurityModule } from './modules/security/security.module';
import { HealthModule } from './modules/health/health.module';
import { TicketsModule } from './modules/tickets/tickets.module';
import { LedgerModule } from './modules/ledger/ledger.module';
import { CommandModule } from './modules/command/command.module';

/**
 * WOPC 根模块 — 安全基座注册
 *
 * 全局 Guards 执行顺序（NestJS 按注册顺序执行）：
 * 1. JwtAuthGuard — JWT 认证（@Public() 跳过）
 * 2. RolesGuard — 角色校验（@Roles() 声明时生效）
 * 3. IpGuard — IP 白名单/黑名单
 * 4. ApiKeyGuard — 服务间 API Key 鉴权
 * 5. PermissionsGuard — 细粒度权限
 */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    EventEmitterModule.forRoot(),
    AuthModule,
    WalletsModule,
    DashboardModule,
    UsersModule,
    CompaniesModule,
    BanksModule,
    PaymentsModule,
    PaymentGatewayModule,
    TaxModule,
    LegalModule,
    AiModule,
    VideosModule,
    MediaModule,
    DocumentsModule,
    DlcModule,
    DvsfModule,
    OrdersModule,
    NotificationsModule,
    DidModule,
    SystemModule,
    OpenClawModule,
    N8nModule,
    AiModelsModule,
    BpmModule,
    LiveModule,
    AcquisitionModule,
    AiTvModule,
    RegistrationModule,
    KycModule,
    SbtModule,
    PlatformAccessModule,
    EvidenceModule,
    SignatureModule,
    N8nIntegrationModule,
    BlockchainModule,
    AiCardModule,
    MyCardsModule,
    DiscoverModule,
    ServicesCatalogModule,
    VmosModule,
    SmsModule,
    TtsModule,
    FilesModule,
    HealthModule,
    TicketsModule,
    LedgerModule,
    SecurityModule,
    CommandModule,
  ],
  providers: [
    PrismaService,
    AuditService,
    ConfigValidationService,
    // ===== 全局 Guards =====
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: IpGuard },
    { provide: APP_GUARD, useClass: ApiKeyGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // 认证端点：严格限制（10次/分钟）
    consumer
      .apply(new RateLimitMiddleware(60_000, 10).use.bind(new RateLimitMiddleware(60_000, 10)))
      .forRoutes('api/v1/auth/*');

    // Webhook 端点：宽松限制（60次/分钟）
    // 注：path-to-regexp v8+ 不再支持 *callback* / *webhook* 等嵌入式通配符语法，
    // 改为按实际 controller 路由前缀精确匹配。
    consumer
      .apply(new RateLimitMiddleware(60_000, 60).use.bind(new RateLimitMiddleware(60_000, 60)))
      .forRoutes(
        'api/v1/did/webhooks/*',
        'api/v1/payment-gateway/webhook/*',
        'api/v1/payment-gateway/*/callback',
        'api/v1/payment-gateway/*/webhook'
      );

    // AI 端点：中等限制（20次/分钟）
    consumer
      .apply(new RateLimitMiddleware(60_000, 20).use.bind(new RateLimitMiddleware(60_000, 20)))
      .forRoutes('api/v1/ai/*', 'api/v1/ai-chat/*');

    // 文件上传：限制（10次/分钟）
    consumer
      .apply(new RateLimitMiddleware(60_000, 10).use.bind(new RateLimitMiddleware(60_000, 10)))
      .forRoutes('POST', 'api/v1/files/upload', 'api/v1/files/upload-multiple');

    // 全局 API：默认限制（100次/分钟）
    consumer
      .apply(new RateLimitMiddleware(60_000, 100).use.bind(new RateLimitMiddleware(60_000, 100)))
      .forRoutes('api/*');
  }
}
