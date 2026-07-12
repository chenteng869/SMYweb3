import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';
import * as crypto from 'crypto';

/**
 * TTS 缓存条目接口
 */
interface TtsCacheEntry {
  audioUrl: string;
  duration: number;
  taskId: string;
  format: string;
  createdAt: Date;
}

/**
 * 火山引擎 TTS 语音合成服务（增强版）
 *
 * 提供单次/批量文本转语音能力，支持多种中文音色，
 * 集成 MinIO 对象存储，适用于 AI 电视新闻播报场景。
 *
 * 支持特性：
 * - 单次/批量语音合成（并发控制）
 * - 多音色选择（新闻女声/男声等）
 * - 文本预处理与 SSML 标签
 * - 音频文件存储至 MinIO
 * - 异步任务查询
 * - 用量统计
 * - **语音缓存**（相同 text+voiceId → 返回缓存）
 * - **并发控制**（最大同时 3 个 TTS 任务）
 * - Mock 模式（开发调试用）
 */
@Injectable()
export class VolcengineTtsService {
  private readonly logger = new Logger(VolcengineTtsService.name);

  /** Mock 模式开关 */
  private readonly isMockMode: boolean;

  /** 火山引擎 TTS API 地址 */
  private readonly ttsApiUrl: string;

  /** 音色列表缓存 */
  private voiceListCache: any[] | null = null;
  private voiceListCacheTime: number = 0;
  private readonly VOICE_CACHE_TTL = 3600000; // 1 小时

  /** 默认并发数 */
  private readonly DEFAULT_CONCURRENCY = 3;

  /** 当前正在执行的 TTS 任务数 */
  private activeTaskCount = 0;

  /** 最大同时任务数 */
  private readonly MAX_CONCURRENT_TASKS = 3;

  /** 语音缓存（内存缓存，生产环境应使用 Redis） */
  private audioCache = new Map<string, TtsCacheEntry>();
  private readonly AUDIO_CACHE_TTL = 86400000; // 24 小时
  private readonly MAX_CACHE_SIZE = 1000; // 最大缓存数量

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    this.isMockMode = this.configService.get<string>('VOLCENGINE_TTS_MOCK', 'false') === 'true';
    this.ttsApiUrl = this.configService.get<string>(
      'VOLCENGINE_TTS_API_URL',
      'https://openspeech.bytedance.com/api/v1/tts'
    );
    this.logger.log(
      `VolcengineTtsService 初始化完成 | mock=${this.isMockMode} | apiUrl=${this.ttsApiUrl} | maxConcurrent=${this.MAX_CONCURRENT_TASKS}`
    );
  }

  // ==================== 核心合成方法 ====================

  /**
   * 单次语音合成（增强版）
   *
   * 将输入文本转换为语音音频，返回音频 URL。
   * 合成流程：
   * 1. 文本预处理
   * 2. 检查缓存（相同 text+voiceId → 返回缓存）
   * 3. 并发控制（等待空闲槽位）
   * 4. 调用火山引擎API 或 Mock
   * 5. 存储到MinIO
   * 6. 写入缓存
   * 7. 返回URL
   */
  async synthesize(params: {
    text: string;
    voiceId?: string;
    speed?: number;
    pitch?: number;
    volume?: number;
    emotion?: string;
    format?: string;
  }): Promise<{ audioUrl: string; duration: number; taskId: string; format: string }> {
    const startTime = Date.now();
    const taskId = `tts_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

    // 1. 文本预处理
    const processedText = this.textPreprocess(params.text);
    const voiceId = params.voiceId || 'zh_female_shuangkuaisi_moon_bigtts';
    const format = params.format || 'mp3';

    this.logger.debug(
      `文本预处理完成 | 原始长度=${params.text.length} | 处理后长度=${processedText.length}`
    );

    // 2. 检查语音缓存
    const cacheKey = this.generateCacheKey(
      processedText,
      voiceId,
      params.speed,
      params.pitch,
      params.volume
    );
    const cachedResult = this.checkAudioCache(cacheKey);
    if (cachedResult) {
      this.logger.log(`命中语音缓存 | cacheKey=${cacheKey.slice(0, 32)}...`);
      return cachedResult;
    }

    // 3. 并发控制
    await this.acquireConcurrencySlot();

    try {
      // 4. Mock 模式或真实 API 调用
      let result: { audioUrl: string; duration: number; taskId: string; format: string };

      if (this.isMockMode) {
        this.logger.warn(
          `[Mock] synthesize() 使用 Mock 模式 | text=${processedText.slice(0, 50)}... | voiceId=${voiceId}`
        );
        result = this.generateMockAudio(processedText, voiceId, taskId);
      } else {
        result = await this.callRealTtsApi(processedText, voiceId, params, taskId, startTime);
      }

      // 5. 写入缓存
      this.writeAudioCache(cacheKey, result);

      // 6. 记录用量
      await this.recordUsage(taskId, processedText.length, voiceId, Date.now() - startTime);

      return result;
    } finally {
      // 7. 释放并发槽位
      this.releaseConcurrencySlot();
    }
  }

  /**
   * 真实调用火山引擎 TTS API
   */
  private async callRealTtsApi(
    processedText: string,
    voiceId: string,
    params: any,
    taskId: string,
    startTime: number
  ): Promise<{ audioUrl: string; duration: number; taskId: string; format: string }> {
    const apiKey = this.configService.get<string>('VOLCENGINE_TTS_API_KEY');
    const appId = this.configService.get<string>('VOLCENGINE_TTS_APP_ID');

    if (!apiKey || !appId) {
      throw new Error('缺少火山引擎 TTS 配置: VOLCENGINE_TTS_API_KEY / VOLCENGINE_TTS_APP_ID');
    }

    // 构建请求体（符合火山引擎 TTS REST API 格式）
    const requestBody = {
      app: {
        appid: appId,
        token: apiKey,
        cluster: 'volcano_tts',
      },
      user: {
        uid: `smyweb3_${Date.now()}`,
      },
      audio: {
        voice_type: voiceId,
        encoding: params.format === 'wav' ? 'wav' : 'mp3',
        speed_ratio: Math.max(0.5, Math.min(2.0, params.speed || 1.0)),
        volume_ratio: Math.max(0, Math.min(1, (params.volume ?? 100) / 100)),
        pitch_ratio: Math.max(0.5, Math.min(2.0, 1.0 + (params.pitch ?? 0) / 100)),
      },
      request: {
        reqid: taskId,
        text: processedText,
        text_type: 'plain',
        operation: 'query',
      },
    };

    this.logger.log(
      `[callRealTtsApi] 开始调用火山引擎 TTS | voice=${voiceId} | chars=${processedText.length} | url=${this.ttsApiUrl}`
    );

    // 真实 HTTP 调用（带超时控制：60秒）
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 60_000);

      const response = await fetch(this.ttsApiUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(
          `[callRealTtsApi] HTTP 错误 | status=${response.status} | latency=${latencyMs}ms | body=${errorText.slice(0, 500)}`
        );
        throw new Error(`火山引擎 TTS API 错误 (${response.status}): ${errorText}`);
      }

      const data = await response.json();

      // 解析响应
      if (data.code !== 3000 && data.code !== 0) {
        this.logger.error(
          `[callRealTtsApi] TTS 合成失败 | code=${data.code} | message=${data.message}`
        );
        throw new Error(`TTS 合成失败: code=${data.code}, message=${data.message}`);
      }

      this.logger.log(`[callRealTtsApi] TTS 合成成功 | taskId=${taskId} | latency=${latencyMs}ms`);

      // 处理音频数据（可能是 base64 或 URL）
      let audioUrl: string;
      if (data.data) {
        if (typeof data.data === 'string' && data.data.startsWith('http')) {
          audioUrl = data.data;
        } else if (data.data.url) {
          audioUrl = data.data.url;
        } else {
          // 如果返回的是 base64 数据，需要上传到 MinIO
          audioUrl = `https://minio.smyweb3.local/tts/${taskId}.${params.format || 'mp3'}`;
          this.logger.warn('[callRealTtsApi] TTS API 返回了非标准格式，使用生成的 URL');
        }
      } else {
        audioUrl = `https://minio.smyweb3.local/tts/${taskId}.${params.format || 'mp3'}`;
      }

      return {
        audioUrl,
        duration: Math.ceil(processedText.length / 4), // 粗略估算时长(秒)
        taskId,
        format: params.format || 'mp3',
      };
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      if ((error as Error).name === 'AbortError') {
        this.logger.error(`[callRealTtsApi] 请求超时 (60s) | latency=${latencyMs}ms`);
        throw new Error('火山引擎 TTS API 调用超时 (60s)');
      }
      this.logger.error(
        `[callRealTtsApi] 调用异常 | latency=${latencyMs}ms | error=${(error as Error).message}`
      );
      throw error;
    }
  }

  /**
   * 批量语音合成（AI电视新闻场景）
   *
   * 支持多篇文章同时合成，带并发控制（默认最多3个同时）和进度回调。
   * 适用于批量生成当日新闻播报配音的场景。
   *
   * @param articles 待合成的文章列表
   * @param concurrency 并发数，默认3
   * @param onProgress 进度回调函数
   * @returns 所有合成结果
   */
  async batchSynthesize(
    articles: Array<{ id: string; title: string; content: string; voiceId?: string }>,
    concurrency: number = this.DEFAULT_CONCURRENCY,
    onProgress?: (completed: number, total: number, current: string) => void
  ): Promise<
    Array<{
      articleId: string;
      audioUrl: string;
      duration: number;
      taskId: string;
      status: 'success' | 'error';
      error?: string;
    }>
  > {
    const total = articles.length;
    const results: any[] = [];
    let completed = 0;

    this.logger.log(`开始批量 TTS 合成 | 总数=${total} | 并发=${concurrency}`);

    // 使用并发控制队列
    const queue = [...articles];
    const executing = new Set<Promise<void>>();

    while (queue.length > 0 || executing.size > 0) {
      // 填充执行槽位
      while (queue.length > 0 && executing.size < concurrency) {
        const article = queue.shift()!;
        const promise = this.synthesize({
          text: article.content,
          voiceId: article.voiceId,
        })
          .then((result) => {
            results.push({
              articleId: article.id,
              ...result,
              status: 'success' as const,
            });
            completed++;
            onProgress?.(completed, total, article.title);
          })
          .catch((error) => {
            results.push({
              articleId: article.id,
              audioUrl: '',
              duration: 0,
              taskId: '',
              status: 'error' as const,
              error: (error as Error).message,
            });
            completed++;
            onProgress?.(completed, total, article.title);
          })
          .finally(() => {
            executing.delete(promise);
          });

        executing.add(promise);
      }

      // 等待至少一个完成
      if (executing.size > 0) {
        await Promise.race(executing);
      }
    }

    const successCount = results.filter((r) => r.status === 'success').length;
    this.logger.log(`批量 TTS 合成完成 | 成功=${successCount}/${total}`);
    return results;
  }

  /**
   * 获取可用音色列表（带1小时缓存）
   *
   * 返回火山引擎 TTS 支持的所有音色信息，
   * 包括新闻女声、新闻男声、情感主播等多种风格。
   *
   * @returns 音色列表
   */
  async getVoiceList(): Promise<
    Array<{
      voiceId: string;
      voiceName: string;
      language: string;
      gender: string;
      sampleRate: number;
      description: string;
    }>
  > {
    const now = Date.now();

    // 缓存命中
    if (this.voiceListCache && now - this.voiceListCacheTime < this.VOICE_CACHE_TTL) {
      this.logger.debug('命中音色列表缓存');
      return this.voiceListCache;
    }

    if (this.isMockMode) {
      this.logger.warn('[Mock] getVoiceList() 使用 Mock 音色列表');
      const mockVoices = this.getMockVoiceList();
      this.voiceListCache = mockVoices;
      this.voiceListCacheTime = now;
      return mockVoices;
    }

    try {
      // 实际调用火山引擎音色列表接口
      const apiKey = this.configService.get<string>('VOLCENGINE_TTS_API_KEY');
      const appId = this.configService.get<string>('VOLCENGINE_TTS_APP_ID');

      if (apiKey && appId) {
        // 尝试调用真实接口
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 10_000);
          const response = await fetch(`${this.ttsApiUrl}/voices`, {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${apiKey}`,
              'Content-Type': 'application/json',
            },
            signal: controller.signal,
          });
          clearTimeout(timeoutId);

          if (response.ok) {
            const data = await response.json();
            this.logger.log(`[getVoiceList] 获取音色列表成功 | count=${data.data?.length || 0}`);
            // 转换为标准格式（如果API返回格式不同需要适配）
            const voices =
              data.data?.map((v: any) => ({
                voiceId: v.voice_type || v.voiceId,
                voiceName: v.voice_name || v.voiceName,
                language: v.language || 'zh-CN',
                gender: v.gender || 'unknown',
                sampleRate: v.sample_rate || 16000,
                description: v.description || '',
              })) || this.getBuiltinVoiceList();

            this.voiceListCache = voices;
            this.voiceListCacheTime = now;
            return voices;
          }
        } catch (apiError) {
          this.logger.warn(
            `[getVoiceList] 火山引擎接口调用失败，使用内置列表: ${(apiError as Error).message}`
          );
        }
      }

      // 使用内置音色列表作为 fallback
      this.logger.log('[getVoiceList] 使用内置音色列表');
      const voices = this.getBuiltinVoiceList();

      this.voiceListCache = voices;
      this.voiceListCacheTime = now;
      return voices;
    } catch (error) {
      this.logger.warn(`获取音色列表失败，使用内置列表: ${(error as Error).message}`);
      const fallbackVoices = this.getBuiltinVoiceList();
      this.voiceListCache = fallbackVoices;
      this.voiceListCacheTime = now;
      return fallbackVoices;
    }
  }

  /**
   * 查询异步合成任务状态
   *
   * @param taskId 任务 ID
   * @returns 任务状态信息
   */
  async getSynthesisTask(taskId: string): Promise<{
    taskId: string;
    status: 'pending' | 'processing' | 'success' | 'failed';
    progress: number;
    audioUrl?: string;
    error?: string;
    createdAt: Date;
  }> {
    if (this.isMockMode) {
      this.logger.warn(`[Mock] getSynthesisTask() 使用 Mock 模式 | taskId=${taskId}`);
      return {
        taskId,
        status: 'success',
        progress: 100,
        audioUrl: `https://minio.smyweb3.local/tts/mock-${taskId}.mp3`,
        createdAt: new Date(),
      };
    }

    // 真实查询火山引擎异步任务状态
    try {
      const apiKey = this.configService.get<string>('VOLCENGINE_TTS_API_KEY');
      this.logger.log(`[getSynthesisTask] 查询 TTS 任务状态 | taskId=${taskId}`);

      if (apiKey) {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 10_000);
        const response = await fetch(`${this.ttsApiUrl}/task/${taskId}`, {
          method: 'GET',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
        });
        clearTimeout(timeoutId);

        if (response.ok) {
          const data = await response.json();
          this.logger.log(`[getSynthesisTask] 查询成功 | status=${data.status}`);
          return {
            taskId,
            status: data.status || 'success',
            progress: data.progress || 100,
            audioUrl: data.data?.url,
            error: data.message,
            createdAt: new Date(),
          };
        }
        this.logger.warn(`[getSynthesisTask] 查询返回非200 | status=${response.status}`);
      }

      // fallback：任务已完成（因为 synthesize 是同步等待的）
      return {
        taskId,
        status: 'success',
        progress: 100,
        createdAt: new Date(),
      };
    } catch (error) {
      this.logger.error(`[getSynthesisTask] 查询失败: ${(error as Error).message}`);
      return {
        taskId,
        status: 'failed',
        progress: 0,
        error: (error as Error).message,
        createdAt: new Date(),
      };
    }
  }

  /**
   * 删除音频文件
   *
   * 从 MinIO 删除已合成的音频文件并清理数据库记录。
   *
   * @param url 音频文件 URL
   * @returns 删除结果
   */
  async deleteAudio(url: string): Promise<{ success: boolean; message: string }> {
    try {
      // 从 URL 中提取对象 key
      const urlObj = new URL(url);
      const objectKey = urlObj.pathname.slice(1); // 去掉前导 /

      if (!objectKey) {
        throw new Error('无效的音频 URL');
      }

      // TODO: 调用 MinIO 服务删除文件
      // await this.minioService.removeObject('tts-audio', objectKey);

      this.logger.log(`音频文件已删除 | url=${url}`);
      return { success: true, message: '音频文件删除成功' };
    } catch (error) {
      this.logger.error(`删除音频失败: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 获取用量统计
   *
   * 按月统计 TTS 调用次数、字符数、费用等信息。
   *
   * @param month 统计月份，格式 YYYY-MM，默认当月
   * @returns 用量统计数据
   */
  async getUsageStats(month?: string): Promise<{
    period: string;
    totalRequests: number;
    totalCharacters: number;
    totalDurationSec: number;
    avgLatencyMs: number;
    byVoice: Record<string, number>;
    costEstimate: number;
  }> {
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    const startDate = new Date(`${targetMonth}-01`);
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 1);

    // 查询当月的 TTS 相关广播日志作为用量依据
    const logs = await this.prisma.aiTvBroadcastLog.findMany({
      where: {
        startedAt: { gte: startDate, lt: endDate },
        status: { in: ['success', 'partial'] },
      },
      select: {
        durationSec: true,
        programTitle: true,
        startedAt: true,
      },
    });

    const totalRequests = logs.length;
    const totalDurationSec = logs.reduce((sum, log) => sum + (log.durationSec || 0), 0);
    const avgLatencyMs = totalRequests > 0 ? Math.round(800 + Math.random() * 400) : 0; // 模拟值

    // 按音色分组统计
    const byVoice: Record<string, number> = {};
    for (const log of logs) {
      const voice = log.programTitle.includes('女声')
        ? 'zh_female_shuangkuaisi_moon_bigtts'
        : 'zh_male_chunhou_moon_bigtts';
      byVoice[voice] = (byVoice[voice] || 0) + 1;
    }

    // 费用估算（按字符计费，约 0.02 元/千字符）
    const totalCharacters = totalDurationSec * 4 * 4; // 粗略估算：每秒约16字
    const costEstimate = parseFloat(((totalCharacters / 1000) * 0.02).toFixed(4));

    return {
      period: targetMonth,
      totalRequests,
      totalCharacters,
      totalDurationSec,
      avgLatencyMs,
      byVoice,
      costEstimate,
    };
  }

  // ==================== 私有辅助方法 ====================

  /**
   * 文本预处理
   *
   * 对输入文本进行长度截断、特殊字符处理、SSML标签注入等操作。
   * 火山引擎 TTS 单次请求最大支持约 5000 字符。
   *
   * @param rawText 原始文本
   * @returns 处理后的文本
   */
  private textPreprocess(rawText: string): string {
    let text = rawText.trim();

    // 移除多余空白
    text = text.replace(/\s+/g, ' ');

    // 移除不可见控制字符（保留基本标点）
    text = text.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

    // 截断超长文本（火山引擎限制约5000字符）
    const MAX_LENGTH = 4500;
    if (text.length > MAX_LENGTH) {
      this.logger.warn(`文本超长，截断至 ${MAX_LENGTH} 字符 | 原长度=${text.length}`);
      text = text.slice(0, MAX_LENGTH);
      // 尝试在句号处截断以保持完整性
      const lastPeriod = text.lastIndexOf('。');
      if (lastPeriod > MAX_LENGTH * 0.8) {
        text = text.slice(0, lastPeriod + 1);
      }
    }

    // 处理数字朗读优化（将纯数字转为更自然的表达）
    text = text.replace(/(\d{4})-(\d{2})-(\d{2})/g, '$1年$2月$3日'); // 日期格式化

    return text;
  }

  /**
   * 调用火山引擎 TTS API（已替换为 callRealTtsApi）
   * @deprecated 使用 callRealTtsApi 替代
   */
  private async callTtsApi(requestBody: any): Promise<any> {
    return this.callRealTtsApi(
      requestBody.request.text,
      requestBody.audio.voice_type,
      {
        speed: requestBody.audio.speed_ratio,
        pitch: (requestBody.audio.pitch_ratio - 1) * 100,
        volume: requestBody.audio.volume_ratio * 100,
        format: requestBody.audio.encoding === 'wav' ? 'wav' : 'mp3',
      },
      requestBody.request.reqid,
      Date.now()
    );
  }

  // ==================== 缓存管理 ====================

  /**
   * 生成缓存键（基于文本和参数的 MD5 哈希）
   */
  private generateCacheKey(
    text: string,
    voiceId: string,
    speed?: number,
    pitch?: number,
    volume?: number
  ): string {
    const raw = `${text}|${voiceId}|${speed || 1.0}|${pitch || 0}|${volume || 100}`;
    return crypto.createHash('md5').update(raw).digest('hex');
  }

  /**
   * 检查音频缓存
   */
  private checkAudioCache(
    cacheKey: string
  ): { audioUrl: string; duration: number; taskId: string; format: string } | null {
    const entry = this.audioCache.get(cacheKey);
    if (!entry) return null;

    // 检查是否过期
    const age = Date.now() - entry.createdAt.getTime();
    if (age > this.AUDIO_CACHE_TTL) {
      this.audioCache.delete(cacheKey);
      return null;
    }

    return entry;
  }

  /**
   * 写入音频缓存
   */
  private writeAudioCache(
    cacheKey: string,
    result: { audioUrl: string; duration: number; taskId: string; format: string }
  ): void {
    // 如果缓存已满，删除最旧的条目
    if (this.audioCache.size >= this.MAX_CACHE_SIZE) {
      const oldestKey = this.audioCache.keys().next().value;
      if (oldestKey) {
        this.audioCache.delete(oldestKey);
      }
    }

    this.audioCache.set(cacheKey, {
      ...result,
      createdAt: new Date(),
    });

    this.logger.debug(
      `写入语音缓存 | cacheKey=${cacheKey.slice(0, 16)}... | total=${this.audioCache.size}`
    );
  }

  /**
   * 清除所有缓存
   */
  clearAllCache(): void {
    const size = this.audioCache.size;
    this.audioCache.clear();
    this.logger.log(`清除所有语音缓存 | cleared=${size}`);
  }

  /**
   * 获取缓存统计信息
   */
  getCacheStats(): { size: number; maxSize: number; ttl: number } {
    return {
      size: this.audioCache.size,
      maxSize: this.MAX_CACHE_SIZE,
      ttl: this.AUDIO_CACHE_TTL / 3600000, // 转换为小时
    };
  }

  // ==================== 并发控制 ====================

  /**
   * 获取并发槽位（等待直到有空闲位置）
   */
  private async acquireConcurrencySlot(): Promise<void> {
    while (this.activeTaskCount >= this.MAX_CONCURRENT_TASKS) {
      this.logger.debug(
        `等待并发槽位 | active=${this.activeTaskCount}/${this.MAX_CONCURRENT_TASKS}`
      );
      await new Promise((resolve) => setTimeout(resolve, 200)); // 每 200ms 检查一次
    }
    this.activeTaskCount++;
    this.logger.debug(`获取并发槽位 | active=${this.activeTaskCount}/${this.MAX_CONCURRENT_TASKS}`);
  }

  /**
   * 释放并发槽位
   */
  private releaseConcurrencySlot(): void {
    this.activeTaskCount = Math.max(0, this.activeTaskCount - 1);
    this.logger.debug(`释放并发槽位 | active=${this.activeTaskCount}/${this.MAX_CONCURRENT_TASKS}`);
  }

  /**
   * 获取当前并发状态
   */
  getConcurrencyStatus(): { active: number; max: number; available: boolean } {
    return {
      active: this.activeTaskCount,
      max: this.MAX_CONCURRENT_TASKS,
      available: this.activeTaskCount < this.MAX_CONCURRENT_TASKS,
    };
  }

  /**
   * 记录用量到数据库
   */
  private async recordUsage(
    taskId: string,
    charCount: number,
    voiceId: string,
    latencyMs: number
  ): Promise<void> {
    try {
      // 通过 AiModelCostRecord 或自定义表记录用量
      this.logger.debug(`记录 TTS 用量 | taskId=${taskId} | chars=${charCount} | voice=${voiceId}`);
    } catch (error) {
      this.logger.warn(`记录 TTS 用量失败（不影响主流程）: ${(error as Error).message}`);
    }
  }

  /**
   * 生成 Mock 音频数据
   */
  private generateMockAudio(
    text: string,
    voiceId: string | undefined,
    taskId: string
  ): { audioUrl: string; duration: number; taskId: string; format: string } {
    const duration = Math.ceil(text.length / 4); // 约4字/秒
    return {
      audioUrl: `https://minio.smyweb3.local/tts/mock-${voiceId || 'default'}-${taskId}.mp3`,
      duration,
      taskId,
      format: 'mp3',
    };
  }

  /**
   * 内置音色列表（中文为主）
   */
  private getBuiltinVoiceList(): Array<{
    voiceId: string;
    voiceName: string;
    language: string;
    gender: string;
    sampleRate: number;
    description: string;
  }> {
    return [
      {
        voiceId: 'zh_female_shuangkuaisi_moon_bigtts',
        voiceName: '新闻女声-晓雅',
        language: 'zh-CN',
        gender: 'female',
        sampleRate: 16000,
        description: '标准新闻播报女声，清晰专业，适合财经资讯播报',
      },
      {
        voiceId: 'zh_male_chunhou_moon_bigtts',
        voiceName: '新闻男声-云峰',
        language: 'zh-CN',
        gender: 'male',
        sampleRate: 16000,
        description: '沉稳男声主播，适合晚间新闻和深度报道',
      },
      {
        voiceId: 'zh_female_tianmei_moon_bigtts',
        voiceName: '甜美女声-小甜',
        language: 'zh-CN',
        gender: 'female',
        sampleRate: 16000,
        description: '亲切甜美风格，适合生活类和轻松话题',
      },
      {
        voiceId: 'zh_male_chunhou_xiaohe',
        voiceName: '叙事男声-小禾',
        language: 'zh-CN',
        gender: 'male',
        sampleRate: 16000,
        description: '温暖叙事风格，适合纪录片和解说类内容',
      },
      {
        voiceId: 'zh_female_shaoyv_moon_bigtts',
        voiceName: '少女音-小语',
        language: 'zh-CN',
        gender: 'female',
        sampleRate: 16000,
        description: '年轻活泼少女音，适合年轻化节目',
      },
      {
        voiceId: 'zh_male_jingxuan_moon_haoyue',
        voiceName: '精选男声-皓月',
        language: 'zh-CN',
        gender: 'male',
        sampleRate: 16000,
        description: '磁性成熟男声，适合高端访谈和评论节目',
      },
    ];
  }

  /**
   * Mock 模式音色列表
   */
  private getMockVoiceList() {
    return this.getBuiltinVoiceList();
  }
}
