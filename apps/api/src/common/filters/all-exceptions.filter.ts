import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

/**
 * 全局异常过滤器 — 统一错误响应格式
 *
 * 输出格式:
 * {
 *   success: false,
 *   code: "ERROR_CODE",
 *   message: "人类可读的错误描述",
 *   details: {},          // 可选：附加信息
 *   timestamp: "ISO-8601",
 *   path: "/api/v1/users/me",
 *   requestId: "uuid"     // 来自 RequestIdInterceptor
 * }
 *
 * 支持的异常类型：
 * 1. HttpException (NestJS 内置)
 * 2. BusinessException (自定义业务异常)
 * 3. QueryFailedError (Prisma 数据库)
 * 4. 未知 Error (兜底)
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest() as Request & { requestId?: string };

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = '服务器内部错误，请稍后重试';
    let details: unknown;

    // ===== 1. BusinessException (自定义业务异常) =====
    if (this.isBusinessException(exception)) {
      const bizEx = exception as any;
      status = bizEx.getStatus();
      code = bizEx.code || 'BUSINESS_ERROR';
      message = bizEx.message || message;
      details = bizEx.details;

      this.logger.warn(
        `[BizException] ${request.method} ${request.originalUrl} code=${code} msg=${message}`
      );
    }
    // ===== 2. HttpException (NestJS 内置) =====
    else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();

      if (typeof res === 'string') {
        message = res;
        code = `HTTP_${status}`;
      } else if (typeof res === 'object' && res !== null) {
        const obj = res as Record<string, unknown>;
        message = (obj.message as string) || message;
        code = (obj.code as string) || `HTTP_${status}`;
        details = obj.details ?? (Array.isArray(obj.message) ? undefined : undefined);

        // ValidationPipe 的错误数组
        if (Array.isArray(obj.message)) {
          message = obj.message[0] || message;
          details = obj.message;
        }
      }
    }
    // ===== 3. Prisma Query Failed =====
    else if (exception instanceof Error && exception.name === 'QueryFailedError') {
      status = HttpStatus.BAD_REQUEST;
      code = 'DATABASE_ERROR';
      message = '数据操作失败';
      details = this.isProduction() ? undefined : (exception as Error).message;

      this.logger.error(
        `[DBError] ${request.method} ${request.originalUrl}`,
        (exception as Error).stack
      );
    }
    // ===== 4. 未知错误 (兜底) =====
    else if (exception instanceof Error) {
      message = this.isProduction() ? '服务器内部错误' : exception.message;
      code = 'INTERNAL_ERROR';

      this.logger.error(
        `[UncaughtException] ${request.method} ${request.originalUrl}`,
        exception.stack
      );
    }

    // 构建标准错误响应
    const errorResponse = {
      success: false,
      code,
      message,
      ...(details !== undefined ? { details } : {}),
      timestamp: new Date().toISOString(),
      path: request.url || request.originalUrl,
      requestId: request.requestId || request.headers['x-request-id'] || '-',
    };

    // 不暴露内部堆栈给客户端
    if (!response.headersSent) {
      response.status(status).json(errorResponse);
    }
  }

  private isBusinessException(ex: unknown): boolean {
    return (
      ex instanceof Error &&
      'code' in ex &&
      typeof (ex as any).code === 'string' &&
      'getStatus' in ex &&
      typeof (ex as any).getStatus === 'function'
    );
  }

  private isProduction(): boolean {
    return (process.env.NODE_ENV || 'development') === 'production';
  }
}
