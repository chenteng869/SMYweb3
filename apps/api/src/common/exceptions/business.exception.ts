import { HttpException, HttpStatus } from '@nestjs/common';

/**
 * 业务异常类
 *
 * 用于抛出带有业务错误码的结构化异常，
 * AllExceptionsFilter 会自动将其格式化为标准错误响应。
 *
 * @example
 * throw new BusinessException('USER_NOT_FOUND', '用户不存在', 404)
 * throw new BusinessException('BALANCE_INSUFFICIENT', '余额不足', 400, { current: 100, required: 200 })
 */
export class BusinessException extends HttpException {
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    code: string,
    message: string,
    status: HttpStatus = HttpStatus.BAD_REQUEST,
    details?: unknown
  ) {
    super({ code, message, details }, status);
    this.code = code;
    this.details = details;
  }
}

/**
 * 常用业务异常快捷工厂方法
 */
export class BizError {
  static notFound(resource: string = '资源') {
    return new BusinessException(
      `${resource.toUpperCase()}_NOT_FOUND`,
      `${resource}不存在`,
      HttpStatus.NOT_FOUND
    );
  }

  static forbidden(message: string = '无权限') {
    return new BusinessException('FORBIDDEN', message, HttpStatus.FORBIDDEN);
  }

  static unauthorized(message: string = '未登录或登录已过期') {
    return new BusinessException('UNAUTHORIZED', message, HttpStatus.UNAUTHORIZED);
  }

  static badRequest(code: string, message: string, details?: unknown) {
    return new BusinessException(code, message, HttpStatus.BAD_REQUEST, details);
  }

  static conflict(message: string = '数据冲突') {
    return new BusinessException('CONFLICT', message, HttpStatus.CONFLICT);
  }

  static tooManyRequests(message: string = '请求过于频繁', retryAfter?: number) {
    const err = new BusinessException('RATE_LIMIT_EXCEEDED', message, HttpStatus.TOO_MANY_REQUESTS);
    return err;
  }
}
