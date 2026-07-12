import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'crypto';
import { RedisService } from '../../common/services/redis.service';

/**
 * JWT Token 黑名单服务
 *
 * 功能：
 * 1. 将 token 加入黑名单（Redis SETEX，TTL = token 剩余有效期）
 * 2. 检查 token 是否已被拉黑
 * 3. 支持批量失效（改密码/禁用账户时）
 *
 * 使用方式：
 * - logout 时调用 blacklist(token, ttl)
 * - 改密码时调用 invalidateUser(userId)
 * - JwtAuthGuard 中调用 isBlacklisted(token)
 */
@Injectable()
export class TokenBlacklistService {
  private readonly logger = new Logger(TokenBlacklistService.name);
  private readonly KEY_PREFIX = 'blacklist:token:';
  // 用户级失效时间戳前缀 —— 不需要知道具体 token 字符串就能让某用户此前签发的
  // 所有 token 一次性失效（强制下线场景）。原理同"改密码后所有旧 token 失效"。
  private readonly USER_INVALIDATE_PREFIX = 'blacklist:user-invalidated-after:';

  constructor(private readonly redis: RedisService) {}

  /**
   * 将 token 加入黑名单
   * @param rawToken 原始 JWT 字符串
   * @param ttlSeconds 过期时间（秒），通常设为 JWT 的 expiresIn
   */
  async blacklist(rawToken: string, ttlSeconds: number): Promise<void> {
    const hash = this.hashToken(rawToken);
    const key = `${this.KEY_PREFIX}${hash}`;
    await this.redis.set(key, '1', ttlSeconds);
    this.logger.debug(`Token blacklisted (TTL=${ttlSeconds}s)`);
  }

  /**
   * 检查 token 是否在黑名单中
   */
  async isBlacklisted(rawToken: string): Promise<boolean> {
    const hash = this.hashToken(rawToken);
    const key = `${this.KEY_PREFIX}${hash}`;
    const result = await this.redis.get(key);
    return result === '1';
  }

  /**
   * 强制下线某用户 —— 不需要拿到具体 token 字符串，标记"此时间点之前签发的
   * token 全部失效"，配合 JwtAuthGuard 里对 payload.iat 的校验生效。
   * userType 区分 admin/user 两套 id 空间，避免同一个数字 id 混用。
   */
  async invalidateUserAfter(
    userId: number,
    userType: 'admin' | 'user',
    ttlSeconds: number = 30 * 24 * 3600
  ): Promise<void> {
    const key = `${this.USER_INVALIDATE_PREFIX}${userType}:${userId}`;
    await this.redis.set(key, String(Math.floor(Date.now() / 1000)), ttlSeconds);
    this.logger.log(`User invalidated: ${userType}:${userId}`);
  }

  /** 检查某 token 的签发时间是否早于该用户的强制失效时间点 */
  async isTokenInvalidatedForUser(
    userId: number,
    userType: 'admin' | 'user',
    issuedAtSeconds?: number
  ): Promise<boolean> {
    if (!issuedAtSeconds) return false;
    const key = `${this.USER_INVALIDATE_PREFIX}${userType}:${userId}`;
    const val = await this.redis.get(key);
    if (!val) return false;
    return issuedAtSeconds <= Number(val);
  }

  /** SHA-256 哈希 token（不存储原始值） */
  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
