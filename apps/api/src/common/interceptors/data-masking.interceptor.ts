import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { Reflector } from '@nestjs/core';
import { SKIP_TRANSFORM_KEY } from '../interceptors/transform.interceptor';

/**
 * 数据脱敏拦截器
 *
 * 自动对响应中的敏感字段进行脱敏处理：
 * - phone: 138****1234
 * - email: j***n@example.com
 * - idCard: 110***********1234
 * - bankCard: **** **** **** 1234
 *
 * 使用 @SkipTransform() 可跳过特定路由
 */
@Injectable()
export class DataMaskingInterceptor implements NestInterceptor<any, any> {
  constructor(private reflector?: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const skipTransform = this.reflector?.getAllAndOverride<boolean>(SKIP_TRANSFORM_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skipTransform) return next.handle();

    return next.handle().pipe(map((data) => maskSensitiveData(data)));
  }
}

/** 递归脱敏 — 支持对象和数组，使用 WeakSet 防止循环引用导致栈溢出 */
function maskSensitiveData(data: any, visited = new WeakSet<object>()): any {
  if (!data || typeof data !== 'object') return data;

  // Date 实例没有自己的可枚举属性，走下面的 Object.keys 递归会被拍扁成 {}
  if (data instanceof Date) return data;

  // 防止循环引用（Prisma 模型常有双向关系）
  if (visited.has(data)) return data;
  visited.add(data);

  if (Array.isArray(data)) return data.map((item) => maskSensitiveData(item, visited));

  const clone: Record<string, any> = {};

  for (const key of Object.keys(data)) {
    const value = (data as Record<string, any>)[key];

    if (value && typeof value === 'object') {
      clone[key] = maskSensitiveData(value, visited);
    } else {
      clone[key] = maskField(key, value);
    }
  }

  return clone;
}

function maskField(key: string, value: any): any {
  if (typeof value !== 'string') return value;

  switch (key.toLowerCase()) {
    case 'phone':
    case 'mobile':
    case 'tel':
    case 'contactphone':
      return value.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2');

    case 'email':
      return value.replace(/^(.)[^@]*(@.+)$/, '$1***$2');

    case 'idcard':
    case 'idnumber':
    case 'idno':
    case 'id_card':
    case 'legalpersonid':
    case 'legalpersonidno':
      if (value.length >= 10) {
        return value.slice(0, 3) + '*'.repeat(value.length - 7) + value.slice(-4);
      }
      return '***';

    case 'bankaccount':
    case 'accountnumber':
    case 'bankcard':
    case 'cardno':
      if (value.replace(/\s/g, '').length >= 8) {
        const clean = value.replace(/\s/g, '');
        return clean.slice(0, 4) + ' **** **** ' + clean.slice(-4);
      }
      return '****';

    case 'password':
    case 'passwordhash':
    case 'secret':
      return '******';

    default:
      return value;
  }
}
