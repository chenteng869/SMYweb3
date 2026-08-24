import 'reflect-metadata';
import { setDefaultResultOrder } from 'dns';
// 本机 IPv6 出网路径不稳定（TLS 握手前连接被断开），Node 默认 DNS 解析优先尝试 IPv6，
// 会导致所有出站 HTTPS 调用（Stripe/TronGrid/百度OCR/DeepSeek/制裁名单同步等）随机失败，
// 报错信息是无实际含义的通用 "fetch failed"。强制 IPv4 优先解决。
setDefaultResultOrder('ipv4first');
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { ValidationPipe, VersioningType } from '@nestjs/common';
import helmet from 'helmet';
import * as compressionModule from 'compression';
import * as cookieParserModule from 'cookie-parser';

const compression = (compressionModule as any).default || compressionModule;
const cookieParser = (cookieParserModule as any).default || cookieParserModule;
import { AppModule } from './app.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { DataMaskingInterceptor } from './common/interceptors/data-masking.interceptor';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { AuditLoggerMiddleware } from './common/middleware/audit-logger.middleware';
import { I18nMiddleware } from './common/i18n.middleware';
import { validateEnv } from './config/env.validation';

/**
 * WOPC API Bootstrap — 安全基座
 *
 * 安全层（从外到内）：
 * 1. Helmet (HTTP 安全头)
 * 2. Compression (Gzip)
 * 3. CookieParser
 * 4. CORS 白名单
 * 5. API 版本控制 /api/v1/
 * 6. 全局 ValidationPipe (严格模式)
 * 7. 全局异常过滤器
 * 8. 拦截器链: RequestId → ResponseTransform → DataMasking
 * 9. 审计日志中间件
 * 10. Swagger 仅非生产环境
 */
async function bootstrap() {
  // ===== 0. 环境校验（生产环境强制检查）=====
  validateEnv();

  const app = await NestFactory.create(AppModule, {
    bufferLogs: true,
    logger: ['error', 'warn', 'log', 'debug'],
  });

  const isProduction = (process.env.NODE_ENV || 'development') === 'production';

  // ===== 1. HTTP 安全头 =====
  app.use(
    helmet({
      contentSecurityPolicy: isProduction ? undefined : false,
      crossOriginEmbedderPolicy: false,
    })
  );

  // ===== 2. Gzip 压缩 =====
  app.use(compression({ threshold: 1024 }));

  // ===== 3. Cookie 解析 =====
  app.use(cookieParser());

  // ===== 4. CORS 白名单 =====
  app.enableCors({
    origin: isProduction ? process.env.CORS_ORIGIN?.split(',').map((s) => s.trim()) || [] : true, // 开发环境允许所有来源
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Authorization',
      'Content-Type',
      'X-Request-ID',
      'X-API-Key',
      'X-Webhook-Signature',
      'Accept-Language',
    ],
    exposedHeaders: [
      'X-Request-ID',
      'X-RateLimit-Limit',
      'X-RateLimit-Remaining',
      'X-RateLimit-Reset',
    ],
    maxAge: 86400,
  });

  // ===== 5. API 版本控制 =====
  app.setGlobalPrefix('api');
  app.enableVersioning({
    type: VersioningType.URI,
    defaultVersion: '1',
    prefix: 'v',
  });

  // ===== 6. I18n 中间件 =====
  const i18nMiddleware = new I18nMiddleware();
  app.use((req: any, res: any, next: any) => i18nMiddleware.use(req, res, next));

  // ===== 7. 全局 ValidationPipe（严格模式）=====
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // 剥离未声明的属性
      forbidNonWhitelisted: true, // 未声明属性直接报错
      transform: true, // 自动类型转换
      transformOptions: {
        enableImplicitConversion: true,
      },
      stopAtFirstError: false, // 返回所有错误
      errorHttpStatusCode: 422,
    })
  );

  // ===== 8. 全局异常过滤器 =====
  app.useGlobalFilters(new AllExceptionsFilter());

  // ===== 9. 拦截器链（顺序重要）=====
  app.useGlobalInterceptors(
    new RequestIdInterceptor(), // 1st: 注入 requestId
    new TransformInterceptor(), // 2nd: 统一响应格式
    new DataMaskingInterceptor() // 3rd: 数据脱敏
  );

  // ===== 10. 审计日志中间件 =====
  app.use(new AuditLoggerMiddleware().use.bind(new AuditLoggerMiddleware()));

  // ===== 11. Swagger 文档（仅非生产环境）=====
  if (!isProduction && process.env.ENABLE_API_DOCS !== 'false') {
    const config = new DocumentBuilder()
      .setTitle('WOPC 创业家 平台 API')
      .setDescription(
        'WOPC Samoa Entrepreneur Platform - 生产级安全API\n\n' +
          '包含: Auth / User / Company / Payment / Ledger / AI / KYC / SMS / File / Ticket / Registration 等'
      )
      .setVersion('1.0.0')
      .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, 'jwt')
      .addApiKey({ type: 'apiKey', in: 'header', name: 'X-API-Key' }, 'api-key')
      .build();
    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('api/docs', app, document);

    console.log(`📚 Swagger: http://localhost:${process.env.PORT || 3001}/api/docs`);
  }

  // ===== 12. 启动监听 =====
  const port = parseInt(process.env.PORT || '3001', 10);
  await app.listen(port, '0.0.0.0');

  console.log('');
  console.log(`╔════════════════════════════════════════╗`);
  console.log(`║   WOPC API 已启动                       ║`);
  console.log(`║   环境: ${isProduction ? 'PRODUCTION ⚠️  ' : 'DEVELOPMENT'}                 ║`);
  console.log(`║   地址: http://0.0.0.0:${port}               ║`);
  console.log(`║   版本: /api/v1/*                         ║`);
  console.log(`╚════════════════════════════════════════╝`);
  console.log('');

  // 优雅关闭信号处理
  app.enableShutdownHooks();
}

bootstrap().catch((err) => {
  console.error('[Bootstrap] 启动失败:', err.message);
  if (err.stack) console.error(err.stack);
  process.exit(1);
});
