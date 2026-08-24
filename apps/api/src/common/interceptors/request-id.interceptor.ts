import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { v4 as uuidv4 } from 'uuid';

/**
 * Request ID 拦截器
 *
 * 功能：
 * 1. 从 X-Request-ID 头读取或生成 UUID
 * 2. 注入到响应头 X-Request-ID
 * 3. 写入 req.requestId 供后续 Filter/Middleware 使用
 */
@Injectable()
export class RequestIdInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler) {
    const request = context.switchToHttp().getRequest();
    const response = context.switchToHttp().getResponse();

    const requestId = request.headers['x-request-id'] || uuidv4();

    request.requestId = requestId;
    response.setHeader('X-Request-ID', requestId);

    return next.handle();
  }
}
