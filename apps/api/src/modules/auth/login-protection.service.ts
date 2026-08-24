import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../common/services/redis.service';

/**
 * 登录暴力破解防护服务
 *
 * 策略：
 * 1. 同一账号 5 次失败后锁定 30 分钟
 * 2. 同一 IP 10 次失败后锁定 15 分钟
 * 3. 使用 Redis 计数器，TTL 自动过期解锁
 */
@Injectable()
export class LoginProtectionService {
  private readonly logger = new Logger(LoginProtectionService.name);

  // 配置常量
  private static readonly MAX_ATTEMPTS_PER_ACCOUNT = 5;
  private static readonly ACCOUNT_LOCK_DURATION_SEC = 30 * 60; // 30 minutes
  private static readonly MAX_ATTEMPTS_PER_IP = 10;
  private static readonly IP_LOCK_DURATION_SEC = 15 * 60; // 15 minutes

  constructor(private redis: RedisService) {}

  /** 记录一次失败尝试，返回是否应锁定 */
  async recordFailedAttempt(
    accountKey: string,
    ip: string
  ): Promise<{ locked: boolean; reason?: string; remainingAttempts?: number }> {
    const accountRedisKey = `login:fail:${accountKey}`;
    const ipRedisKey = `login:ip_fail:${ip}`;

    // 账号级别计数
    const accountFailCount = await this.redis.incr(accountRedisKey);
    if (accountFailCount === 1) {
      await this.redis.expire(accountRedisKey, LoginProtectionService.ACCOUNT_LOCK_DURATION_SEC);
    }

    // IP 级别计数
    const ipFailCount = await this.redis.incr(ipRedisKey);
    if (ipFailCount === 1) {
      await this.redis.expire(ipRedisKey, LoginProtectionService.IP_LOCK_DURATION_SEC);
    }

    const remainingAccount = Math.max(
      0,
      LoginProtectionService.MAX_ATTEMPTS_PER_ACCOUNT - accountFailCount
    );
    const remainingIP = Math.max(0, LoginProtectionService.MAX_ATTEMPTS_PER_IP - ipFailCount);

    // 检查是否触发锁定
    if (accountFailCount >= LoginProtectionService.MAX_ATTEMPTS_PER_ACCOUNT) {
      return {
        locked: true,
        reason: `账号已锁定：连续 ${LoginProtectionService.MAX_ATTEMPTS_PER_ACCOUNT} 次失败，请 ${Math.floor(LoginProtectionService.ACCOUNT_LOCK_DURATION_SEC / 60)} 分钟后重试`,
      };
    }

    if (ipFailCount >= LoginProtectionService.MAX_ATTEMPTS_PER_IP) {
      return { locked: true, reason: 'IP 已限制：多次失败尝试' };
    }

    return { locked: false, remainingAttempts: Math.min(remainingAccount, remainingIP) };
  }

  /** 检查账号/IP 是否被锁定 */
  async isLocked(
    accountKey: string,
    ip: string
  ): Promise<{ locked: boolean; reason?: string; retryAfterSec?: number }> {
    const accountRedisKey = `login:fail:${accountKey}`;
    const ipRedisKey = `login:ip_fail:${ip}`;

    const [accountTtl, ipTtl] = await Promise.all([
      this.redis.ttl(accountRedisKey),
      this.redis.ttl(ipRedisKey),
    ]);

    // 如果计数存在且达到阈值，说明被锁定
    const accountCount = await this.redis.get(accountRedisKey);
    const ipCount = await this.redis.get(ipRedisKey);

    if (
      accountCount &&
      parseInt(accountCount) >= LoginProtectionService.MAX_ATTEMPTS_PER_ACCOUNT &&
      accountTtl > 0
    ) {
      return { locked: true, reason: '账号已锁定（登录失败次数过多）', retryAfterSec: accountTtl };
    }

    if (ipCount && parseInt(ipCount) >= LoginProtectionService.MAX_ATTEMPTS_PER_IP && ipTtl > 0) {
      return { locked: true, reason: 'IP 已被临时限制', retryAfterSec: ipTtl };
    }

    return { locked: false };
  }

  /** 登录成功后清除失败计数 */
  async clearFailedAttempts(accountKey: string, ip: string): Promise<void> {
    await Promise.all([
      this.redis.del(`login:fail:${accountKey}`),
      this.redis.del(`login:ip_fail:${ip}`),
    ]);
  }
}
