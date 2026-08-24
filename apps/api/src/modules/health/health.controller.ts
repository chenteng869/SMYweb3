import { Controller, Get } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Public } from '../../common/decorators/public.decorator';
import { PrismaService } from '../../common/prisma.service';
import { RedisService } from '../../common/services/redis.service';

/**
 * 健康检查控制器
 *
 * - GET /health/live → 存活探针（不依赖外部服务）
 * - GET /health/ready → 就绪探针（检查 DB + Redis 连接）
 */
@ApiTags('🏥 健康检查')
@Controller('health')
@Public() // 健康端点无需认证
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService
  ) {}

  /**
   * Liveness Probe - 应用是否存活
   * 不依赖外部服务，仅返回基本状态
   */
  @Get('live')
  @ApiOperation({ summary: '存活探针', description: '检查应用进程是否存活，不依赖外部服务' })
  @ApiResponse({ status: 200, description: '应用存活' })
  liveness() {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
    };
  }

  /**
   * Readiness Probe - 应用是否就绪（可接收流量）
   * 检查所有关键依赖：数据库 + Redis
   */
  @Get('ready')
  @ApiOperation({ summary: '就绪探针', description: '检查所有关键依赖（数据库 + Redis）是否就绪' })
  @ApiResponse({ status: 200, description: '依赖全部就绪' })
  @ApiResponse({ status: 503, description: '依赖未就绪' })
  async readiness() {
    const checks = {
      db: false,
      redis: false,
    };

    // 检查数据库连接
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      checks.db = true;
    } catch (error) {
      console.error('Health check - DB connection failed:', error.message);
    }

    // 检查 Redis 连接
    try {
      // 使用简单的 exists 检查来验证连接是否正常
      await this.redis.exists('__health_check__');
      checks.redis = true;
    } catch (error) {
      console.error('Health check - Redis connection failed:', error.message);
    }

    const isReady = checks.db && checks.redis;

    return {
      status: isReady ? 'ready' : 'not_ready',
      timestamp: new Date().toISOString(),
      checks,
    };
  }
}
