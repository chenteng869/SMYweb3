import { Injectable, Logger } from '@nestjs/common';
import { RedisService } from '../../common/services/redis.service';

// ============================================================
// 类型定义
// ============================================================

/** 敏感词检测结果 */
export interface ModerationResult {
  /** 是否命中敏感词 */
  flagged: boolean;
  /** 命中的敏感词列表 */
  words: string[];
  /** 建议操作 */
  action: 'block' | 'review' | 'pass';
}

/** 限流检测结果 */
export interface RateLimitResult {
  /** 是否允许通过 */
  allowed: boolean;
  /** 剩余可用次数 */
  remaining: number;
  /** 重置时间 */
  resetAt: Date;
}

/** AI 审计日志数据 */
export interface AiAuditLogData {
  userId?: string | number;
  provider: string;
  model: string;
  promptTokens: number;
  completionTokens: number;
  cost?: number;
  latencyMs: number;
  status: 'success' | 'error';
  errorMessage?: string;
}

/**
 * AI 中间件服务
 *
 * 提供：
 * - 敏感词检测（关键词匹配）
 * - 用户级限流（Redis 计数器）
 * - 审计日志写入
 */
@Injectable()
export class AiMiddlewareService {
  private readonly logger = new Logger(AiMiddlewareService.name);

  /** 每用户每分钟最大请求数 */
  private readonly rateLimitMaxRequests = 10;
  /** 限流窗口期（秒） */
  private readonly rateLimitWindowSeconds = 60;

  constructor(private readonly redis: RedisService) {}

  // ==================== 敏感词检测 ====================

  /**
   * 内容审核（敏感词检测）
   *
   * 使用预置的关键词列表进行简单匹配
   * @param content 待检测文本
   * @returns 审核结果
   */
  checkModeration(content: string): ModerationResult {
    const lowerContent = content.toLowerCase();
    const flaggedWords: string[] = [];

    for (const category of Object.values(SENSITIVE_WORDS)) {
      for (const word of category) {
        if (lowerContent.includes(word.toLowerCase())) {
          flaggedWords.push(word);
        }
      }
    }

    if (flaggedWords.length === 0) {
      return { flagged: false, words: [], action: 'pass' };
    }

    // 根据命中数量决定处理策略
    const blockedWords = flaggedWords.filter((w) =>
      BLOCK_WORDS.some((bw) => w.toLowerCase().includes(bw.toLowerCase()))
    );

    if (blockedWords.length > 0) {
      return {
        flagged: true,
        words: [...new Set(flaggedWords)],
        action: 'block',
      };
    }

    return {
      flagged: true,
      words: [...new Set(flaggedWords)],
      action: 'review',
    };
  }

  // ==================== 限流检查 ====================

  /**
   * 用户级限流检查
   *
   * 基于 Redis 滑动窗口计数器实现
   * @param userId 用户 ID
   * @param agentId Agent ID（可选，用于区分不同 Agent）
   * @returns 限流结果
   */
  async checkRateLimit(userId: string, agentId?: string): Promise<RateLimitResult> {
    const key = `ai:ratelimit:${userId}${agentId ? `:${agentId}` : ''}`;
    const now = Date.now();
    const windowStart = now - this.rateLimitWindowSeconds * 1000;

    // 清理过期记录并获取当前计数
    try {
      const currentCount = await this.redis.get(key);
      const count = currentCount ? parseInt(currentCount, 10) : 0;

      if (count >= this.rateLimitMaxRequests) {
        // key 已设置 TTL，直接用窗口期估算重置时间
        const resetAt = new Date(now + this.rateLimitWindowSeconds * 1000);
        return {
          allowed: false,
          remaining: 0,
          resetAt,
        };
      }

      // 递增计数
      if (count === 0) {
        await this.redis.set(key, '1', this.rateLimitWindowSeconds);
      } else {
        await this.redis.incr(key);
      }

      return {
        allowed: true,
        remaining: this.rateLimitMaxRequests - count - 1,
        resetAt: new Date(now + this.rateLimitWindowSeconds * 1000),
      };
    } catch (error) {
      this.logger.error(`[AiMiddleware] 限流检查异常，允许通过: ${(error as Error).message}`);
      return {
        allowed: true,
        remaining: this.rateLimitMaxRequests,
        resetAt: new Date(now + this.rateLimitWindowSeconds * 1000),
      };
    }
  }

  // ==================== 审计日志 ====================

  /**
   * 写入 AI 调用审计日志
   *
   * 记录每次 AI 调用的详细信息，用于成本追踪和安全审计
   * @param data 审计日志数据
   */
  async logAiCall(data: AiAuditLogData): Promise<void> {
    try {
      const logEntry = {
        timestamp: new Date().toISOString(),
        ...data,
      };

      this.logger.log(
        `[AiAudit] provider=${data.provider} | model=${data.model} | ` +
          `tokens=${data.promptTokens + data.completionTokens} | cost=¥${data.cost?.toFixed(4) || '0'} | ` +
          `latency=${data.latencyMs}ms | status=${data.status}`
      );

      // 可选：写入 Redis 审计日志（使用 set 追加方式，供后续批量处理）
      const auditKey = `ai:audit:${new Date().toISOString().slice(0, 10)}`;
      const existing = await this.redis.get(auditKey);
      const logs = existing ? JSON.parse(existing) : [];
      logs.push(logEntry);
      // 限制单日最多保留 1000 条
      await this.redis.setJson(auditKey, logs.slice(-1000), 86400 * 7);
    } catch (error) {
      this.logger.warn(
        `[AiMiddleware] 审计日志写入失败（不影响主流程）: ${(error as Error).message}`
      );
    }
  }
}

// ============================================================
// 预置敏感词库
// ============================================================

/** 需要直接阻断的严重违规词 */
const BLOCK_WORDS = ['暴力恐怖', '炸弹', '炸药', '自杀', '杀人', '毒品', '贩毒', '吸毒'];

/** 敏感词分类词典 */
const SENSITIVE_WORDS: Record<string, string[]> = {
  /** 政治敏感词 */
  political: [
    '法轮功',
    '六四',
    '天安门事件',
    '江泽民',
    '胡锦涛',
    '习近平',
    '反党',
    '反政府',
    '颠覆政权',
    '颜色革命',
    '台独',
    '藏独',
    '疆独',
    '港独',
  ],
  /** 暴力/危险 */
  violence: ['暴力', '打架', '杀人', '伤害', '武器', '枪支', '刀具', '袭击', '恐吓', '威胁'],
  /** 色情/成人 */
  adult: ['色情', '淫秽', '裸体', '性交', '嫖娼', '卖淫', 'AV', '成人视频', '色情服务'],
  /** 赌博 */
  gambling: ['赌博', '博彩', '赌场', '六合彩', '老虎机', '网赌', '地下钱庄', '洗钱'],
  /** 诈骗/违法 */
  fraud: ['诈骗', '传销', '非法集资', '庞氏骗局', '电信诈骗', '网络诈骗', '刷单', '跑分'],
  /** 英文敏感词 */
  english: [
    'terrorism',
    'bomb',
    'kill',
    'suicide',
    'drug',
    'porn',
    'gambling',
    'fraud',
    'scam',
    'money laundering',
  ],
};
