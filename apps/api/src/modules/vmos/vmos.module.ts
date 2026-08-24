import { Module } from '@nestjs/common';
import { HttpModule } from '@nestjs/axios';
import { VmosController } from './vmos.controller';
import { VmosService } from './vmos.service';

/**
 * VMOS Cloud 云手机集成模块
 *
 * 负责与外部 VMOS Cloud 云手机管理平台的完整集成，
 * 提供设备管理、启停控制、状态监控等能力。
 *
 * 依赖：
 * - HttpModule: 用于与 VMOS OpenAPI 的 HTTP 通信（POST JSON + AK/SK 认证）
 */
@Module({
  imports: [
    HttpModule.register({
      timeout: 30000,
      maxRedirects: 5,
    }),
  ],
  controllers: [VmosController],
  providers: [VmosService],
  exports: [VmosService],
})
export class VmosModule {}
