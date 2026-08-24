import { Injectable, NestMiddleware, Logger } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

/**
 * 请求审计日志中间件
 *
 * 记录每个请求的结构化 JSON 日志，兼容 ELK / Grafana Loki / 云日志服务。
 *
 * 输出格式：
 * {
 *   method, url, statusCode, duration, ip,
 *   userAgent, userId, requestId,
 *   timestamp
 * }
 */
@Injectable()
export class AuditLoggerMiddleware implements NestMiddleware {
  private readonly logger = new Logger(AuditLoggerMiddleware.name);

  // 路径前缀过滤：不记录健康检查等高频低价值请求
  private skipPaths = ['/api/health/live', '/api/health/ready', '/api/metrics'];

  use(req: Request & { user?: any; requestId?: string }, res: Response, next: NextFunction) {
    if (this.skipPaths.some((p) => req.path.startsWith(p))) return next();

    const start = Date.now();

    res.on('finish', () => {
      const duration = Date.now() - start;
      const userId = req.user?.id ?? req.user?.sub ?? null;

      const logEntry = {
        level: res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info',
        method: req.method,
        url: req.originalUrl || req.url,
        statusCode: res.statusCode,
        duration,
        ip: req.ip || req.socket?.remoteAddress,
        userAgent: req.headers['user-agent'] || '-',
        userId,
        requestId: req.requestId || req.headers['x-request-id'] || '-',
        timestamp: new Date().toISOString(),
      };

      // 结构化 JSON 日志输出
      const logFn =
        logEntry.level === 'error'
          ? this.logger.error.bind(this.logger)
          : logEntry.level === 'warn'
            ? this.logger.warn.bind(this.logger)
            : this.logger.log.bind(this.logger);

      logFn(JSON.stringify(logEntry));

      // 慢请求告警 (>3s)
      if (duration > 3000) {
        this.logger.warn(
          `[SlowRequest] ${req.method} ${req.originalUrl} took ${duration}ms (userId=${userId})`
        );
      }
    });

    next();
  }
}
