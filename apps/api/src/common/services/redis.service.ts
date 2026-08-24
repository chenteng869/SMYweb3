import { Injectable, OnModuleDestroy, OnModuleInit, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis, { RedisOptions as IORedisOptions } from 'ioredis';

/**
 * Redis 服务 — TLS + 密码 + 自动重连 + 健康检查
 *
 * 生产级特性：
 * 1. TLS 加密连接（生产环境强制）
 * 2. 密码认证
 * 3. clientName 标识
 * 4. 指数退避重连策略
 * 5. 最大重试次数限制
 * 6. 连接超时 / 命令超时
 * 7. Keep-Alive 心跳
 * 8. 错误日志记录
 * 9. 优雅关闭
 */
@Injectable()
export class RedisService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private client!: Redis;
  private readonly keyPrefix: string;

  constructor(private configService: ConfigService) {
    this.keyPrefix = this.configService.get<string>('REDIS_KEY_PREFIX', 'smyweb3:');
  }

  async onModuleInit() {
    const host = this.configService.get<string>('REDIS_HOST', 'localhost');
    const port = this.configService.get<number>('REDIS_PORT', 6379);
    const password = this.configService.get<string>('REDIS_PASSWORD');
    const isProduction =
      (this.configService.get<string>('NODE_ENV') || 'development') === 'production';

    const config: IORedisOptions & { clientName?: string } = {
      host,
      port,
      password: password || undefined,
      clientName: 'wopc-api',
      retryStrategy: (times: number) => {
        if (times > 10) return null;
        return Math.min(times * 200, 3000);
      },
      maxRetriesPerRequest: 3,
      lazyConnect: false,
      enableReadyCheck: true,
      keepAlive: 10000,
      connectTimeout: 10000,
      commandTimeout: 5000,
      // 生产环境启用 TLS
      tls: isProduction ? {} : undefined,
      // 断线重连
      enableAutoPipelining: true,
      enableOfflineQueue: true,
    };

    this.client = new Redis(config);

    this.client.on('connect', () => {
      this.logger.log(`Redis connected [${host}:${port}]${isProduction ? ' (TLS)' : ''}`);
    });

    this.client.on('error', (err: Error) => {
      this.logger.error(`[RedisError] ${err.message}`);
    });

    this.client.on('reconnecting', () => {
      this.logger.warn('[Redis] 正在重连...');
    });

    this.client.on('close', () => {
      this.logger.warn('[Redis] 连接已关闭');
    });
  }

  async onModuleDestroy() {
    await this.client?.quit();
    this.logger.log('[Redis] 已优雅关闭');
  }

  /** 获取底层 Redis 客户端实例（用于 Pub/Sub 等） */
  get raw(): Redis {
    return this.client;
  }

  /** 获取带前缀的完整 key */
  private prefixedKey(key: string): string {
    return `${this.keyPrefix}${key}`;
  }

  /** 获取带前缀的完整 channel */
  private prefixedChannel(channel: string): string {
    return `${this.keyPrefix}${channel}`;
  }

  // ===== 基础操作 =====

  async get(key: string): Promise<string | null> {
    return this.client.get(this.prefixedKey(key));
  }

  async set(key: string, value: string, ttlSeconds?: number): Promise<'OK'> {
    const fullKey = this.prefixedKey(key);
    if (ttlSeconds) return this.client.setex(fullKey, ttlSeconds, value);
    return this.client.set(fullKey, value);
  }

  async del(key: string): Promise<number> {
    return this.client.del(this.prefixedKey(key));
  }

  async exists(key: string): Promise<boolean> {
    return (await this.client.exists(this.prefixedKey(key))) === 1;
  }

  async expire(key: string, seconds: number): Promise<boolean> {
    return (await this.client.expire(this.prefixedKey(key), seconds)) === 1;
  }

  async ttl(key: string): Promise<number> {
    return this.client.ttl(this.prefixedKey(key));
  }

  // ===== Hash 操作 =====

  async hgetall(key: string): Promise<Record<string, string>> {
    return this.client.hgetall(this.prefixedKey(key));
  }

  async hset(key: string, field: string, value: string): Promise<number> {
    return this.client.hset(this.prefixedKey(key), field, value);
  }

  async hget(key: string, field: string): Promise<string | undefined> {
    return this.client.hget(this.prefixedKey(key), field) || undefined;
  }

  // ===== 计数器操作 =====

  async incr(key: string, by = 1): Promise<number> {
    if (by === 1) return this.client.incr(this.prefixedKey(key));
    return this.client.incrby(this.prefixedKey(key), by);
  }

  async decr(key: string, by = 1): Promise<number> {
    if (by === 1) return this.client.decr(this.prefixedKey(key));
    return this.client.decrby(this.prefixedKey(key), by);
  }

  // ===== Set 操作 =====

  async sadd(key: string, ...members: string[]): Promise<number> {
    return this.client.sadd(this.prefixedKey(key), ...members);
  }

  async sismember(key: string, member: string): Promise<boolean> {
    return (await this.client.sismember(this.prefixedKey(key), member)) === 1;
  }

  async smembers(key: string): Promise<string[]> {
    return this.client.smembers(this.prefixedKey(key));
  }

  // ===== Pub/Sub 操作 =====

  async publish(channel: string, message: string): Promise<number> {
    return this.client.publish(this.prefixedChannel(channel), message);
  }

  // ===== 缓存便捷方法 =====

  async getJson<T>(key: string): Promise<T | null> {
    const raw = await this.get(key);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  async setJson(key: string, value: unknown, ttlSeconds?: number): Promise<'OK'> {
    return this.set(key, JSON.stringify(value), ttlSeconds);
  }

  // ===== 健康检查 =====

  async healthCheck(): Promise<{ status: string; latencyMs: number }> {
    const start = Date.now();
    try {
      await this.client.ping();
      return { status: 'ok', latencyMs: Date.now() - start };
    } catch (e) {
      return { status: 'error', latencyMs: Date.now() - start };
    }
  }

  // ===== 模式匹配（用于缓存失效）=====

  /** 按 glob 模式查找所有匹配的 key（使用 SCAN，生产安全） */
  async getKeysByPattern(pattern: string): Promise<string[]> {
    const fullPattern = this.prefixedKey(pattern);
    let cursor = '0';
    const keys: string[] = [];

    do {
      const [nextCursor, foundKeys] = await this.client.scan(
        cursor,
        'MATCH',
        fullPattern,
        'COUNT',
        100
      );
      cursor = nextCursor;
      keys.push(...foundKeys);
    } while (cursor !== '0');

    return keys;
  }
}
