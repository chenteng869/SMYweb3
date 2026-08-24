import {
  Injectable,
  ExecutionContext,
  NotFoundException,
  UnauthorizedException,
  Inject,
  Optional,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Reflector } from '@nestjs/core';
import { forwardRef } from '@nestjs/common';
import { IS_PUBLIC_KEY, Public } from '../decorators/public.decorator';
import { TokenBlacklistService } from '../../modules/auth/token-blacklist.service';

// Re-export for convenience
export { CurrentUser } from '../decorators/current-user.decorator';
export { Public };

/**
 * JWT 认证 Guard — 全局认证基座
 *
 * 功能增强：
 * 1. @Public() 装饰器跳过认证
 * 2. 生产环境 /api-docs 返回 404
 * 3. Token 黑名单检查（通过 TokenBlacklistService）
 * 4. 统一错误响应格式
 *
 * 注意：TokenBlacklistService 通过 module 注入，
 *       如未注册 AuthModule 则跳过黑名单检查（降级兼容）
 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(
    private reflector: Reflector,
    @Inject(forwardRef(() => TokenBlacklistService))
    @Optional()
    private tokenBlacklist?: TokenBlacklistService
  ) {
    super();
  }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();

    // 生产环境保护：对 /api-docs 路径返回 404
    if (
      (process.env.NODE_ENV || 'development') === 'production' &&
      request.url?.includes('/api-docs')
    ) {
      throw new NotFoundException('API 文档在生产环境中不可用');
    }

    // @Public() 跳过认证
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const result = await super.canActivate(context);
    if (!result) return false;

    // Token 黑名单检查（如果 TokenBlacklistService 可用）
    if (this.tokenBlacklist) {
      const authHeader = request.headers.authorization;
      const token = authHeader?.startsWith('Bearer ') ? authHeader.substring(7) : null;
      if (token) {
        const blacklisted = await this.tokenBlacklist.isBlacklisted(token);
        if (blacklisted) {
          throw new UnauthorizedException('TOKEN_BLACKLISTED');
        }
      }

      // 强制下线检查：管理员在后台"踢人"/用户改密码后，此前签发的所有 token
      // 立即失效，不用等到自然过期（见 TokenBlacklistService.invalidateUserAfter）
      const user = request.user;
      if (user?.id && user?.userType && user?.iat) {
        const invalidated = await this.tokenBlacklist.isTokenInvalidatedForUser(
          user.id,
          user.userType,
          user.iat
        );
        if (invalidated) {
          throw new UnauthorizedException('SESSION_TERMINATED');
        }
      }
    }

    return true;
  }
}
