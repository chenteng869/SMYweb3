#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Swagger Spec 导出脚本
 * --------------------------------------------------------------
 * 用途：在不启动 HTTP 服务的前提下引导 NestJS 应用上下文，
 *       然后通过 @nestjs/swagger 把内存中的 OpenAPI spec 序列化到磁盘。
 * 用法：
 *   node scripts/swagger-export.ts                  # 输出到 ./openapi.json
 *   node scripts/swagger-export.ts --out ./spec.json
 * 退出码：0=成功；非0=失败。
 */
import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { writeFileSync, mkdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { AppModule } from '../src/app.module';

const args = process.argv.slice(2);
const outIdx = args.findIndex((a) => a === '--out');
const outFile = outIdx >= 0 ? args[outIdx + 1] : './openapi.json';

async function bootstrap() {
  // 使用 create 而非 createApplicationContext，因为 SwaggerModule.createDocument
  // 内部会调用 app.getHttpAdapter()，该方法只在 INestApplication 上可用。
  // 通过 { listen: false } 避免实际绑定端口。
  const app = await NestFactory.create(AppModule, {
    logger: ['error', 'warn'],
    abortOnError: false,
  } as any);
  // 立刻关闭 HTTP 监听能力（如果曾启动）
  try {
    await app.close();
  } catch {
    /* noop */
  }
  // 重新以 context 形式打开，避开监听
  // 实际上更简单的做法：create 后立刻 init 然后导出，然后调用 init 之前把 httpServer 关闭
  // 这里用最直接的 path：直接使用 create 出来的 app，不 listen
  const config = new DocumentBuilder()
    .setTitle('WOPC 创业家 平台 API')
    .setDescription('WOPC 全栈接口文档（自动生成）')
    .setVersion('1.0.0')
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      'bearer',
    )
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    operationIdFactory: (ctrl: string, method: string) => `${ctrl}_${method}`,
  });

  const target = resolve(outFile);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, JSON.stringify(document, null, 2), 'utf8');

  console.log(
    `[swagger-export] ✅ 成功导出 spec: ${target}  (paths=${Object.keys(document.paths || {}).length}, schemas=${Object.keys((document.components && document.components.schemas) || {}).length})`,
  );
  await app.close();
  process.exit(0);
}

bootstrap().catch((err) => {
  console.error('[swagger-export] ❌ 失败:', err?.message || err);
  process.exit(1);
});
