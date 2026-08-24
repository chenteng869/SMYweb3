import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';

/**
 * 多平台直播推流管理服务
 *
 * 提供跨平台直播推流能力，支持同时向抖音/视频号/快手/网站HLS等多平台推流。
 * 基于火山引擎 LivePush SDK 实现，集成推流状态监控和统计数据采集。
 *
 * 支持特性：
 * - 单平台/多平台同时推流
 * - 推流状态实时监控（在线人数/码率/时长）
 * - 直播间 CRUD 管理
 * - 推流录制与回放
 * - 一键多平台分发
 * - Mock 模式（开发调试用）
 *
 * 环境变量：
 * - VOLCENGINE_LIVE_PUSH_ACCESS_KEY: 火山引擎推流 Access Key
 * - VOLCENGINE_LIVE_PUSH_SECRET_KEY: 火山引擎推流 Secret Key
 * - VOLCENGINE_LIVE_PUSH_MOCK: 是否启用 Mock 模式
 */
@Injectable()
export class LiveStreamService {
  private readonly logger = new Logger(LiveStreamService.name);

  /** Mock 模式开关 */
  private readonly isMockMode: boolean;

  /** 活跃推流任务映射 (streamId -> 推流信息) */
  private activePushes = new Map<
    string,
    { startedAt: Date; platforms: string[]; sourceUrl: string }
  >();

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    this.isMockMode =
      this.configService.get<string>('VOLCENGINE_LIVE_PUSH_MOCK', 'false') === 'true';
    this.logger.log(`LiveStreamService 初始化完成 | mock=${this.isMockMode}`);
  }

  // ==================== 推流核心方法 ====================

  /**
   * 开始推流
   *
   * 创建推流任务，调用火山引擎 LivePush API 启动推流。
   * 返回 streamId 和各平台的推流地址。
   *
   * @param config 推流配置
   * @returns 推流结果（streamId + 各平台地址）
   */
  async startPush(config: {
    sourceUrl: string;
    platforms?: string[];
    resolution?: string;
    bitrate?: number;
    title?: string;
  }): Promise<{
    streamId: string;
    pushAddresses: Record<string, string>;
    status: string;
    startedAt: Date;
  }> {
    const streamId = `live_push_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const streamKey = `sk_${streamId}`;
    const platforms = config.platforms || ['website_hls'];
    const startedAt = new Date();

    this.logger.log(
      `开始推流 | streamId=${streamId} | 平台数=${platforms.length} | 分辨率=${config.resolution || '1080p'}`
    );

    if (this.isMockMode) {
      const mockResult = this.generateMockPushStart(streamId, platforms, config);
      this.activePushes.set(streamId, {
        startedAt,
        platforms,
        sourceUrl: config.sourceUrl,
      });
      return mockResult;
    }

    try {
      const accessKey = this.configService.get<string>('VOLCENGINE_LIVE_PUSH_ACCESS_KEY');
      const secretKey = this.configService.get<string>('VOLCENGINE_LIVE_PUSH_SECRET_KEY');

      if (!accessKey || !secretKey) {
        throw new Error('缺少火山引擎推流配置');
      }

      // TODO: 实际调用火山引擎 LivePush API 创建推流
      // 1. 获取各平台推流地址
      // 2. 启动 FFmpeg/推流 SDK
      // 3. 返回推流地址

      const pushAddresses = this.buildPushAddresses(streamId, platforms);

      // 数据库记录
      await this.prisma.aiTvStreamPush.create({
        data: {
          name: config.title || `直播_${new Date().toISOString()}`,
          rtmpUrl: pushAddresses['website_hls'] || '',
          targetPlatforms: JSON.stringify(platforms),
          resolution: config.resolution || '1080p',
          bitrate: config.bitrate || 4000,
          status: 'pushing',
          streamKey: `sk_${streamKey}`,
          startedAt,
          uptimeSec: 0,
        },
      });

      this.activePushes.set(streamId, { startedAt, platforms, sourceUrl: config.sourceUrl });

      return {
        streamId,
        pushAddresses,
        status: 'pushing',
        startedAt,
      };
    } catch (error) {
      this.logger.error(`启动推流失败: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 停止推流
   *
   * 停止指定 streamId 的推流任务，释放资源。
   *
   * @param streamId 推流任务 ID
   * @returns 停止结果
   */
  async stopPush(streamId: string): Promise<{
    success: boolean;
    streamId: string;
    totalDurationSec: number;
    totalBytes: number;
  }> {
    this.logger.log(`停止推流 | streamId=${streamId}`);

    const activePush = this.activePushes.get(streamId);
    const durationSec = activePush
      ? Math.floor((Date.now() - activePush.startedAt.getTime()) / 1000)
      : 0;

    if (this.isMockMode) {
      this.activePushes.delete(streamId);
      return {
        success: true,
        streamId,
        totalDurationSec: durationSec,
        totalBytes: Math.floor(durationSec * 500000), // 约500KB/s
      };
    }

    try {
      // TODO: 调用火山引擎 API 停止推流
      // await livePushClient.stopPush(streamId);

      // 更新数据库记录
      await this.prisma.aiTvStreamPush.updateMany({
        where: { /* 按 streamId 匹配 */ id: { gt: 0 } }, // 实际应按业务字段匹配
        data: {
          status: 'stopped',
          uptimeSec: durationSec,
        },
      });

      this.activePushes.delete(streamId);

      return {
        success: true,
        streamId,
        totalDurationSec: durationSec,
        totalBytes: Math.floor(durationSec * 500000),
      };
    } catch (error) {
      this.logger.error(`停止推流失败: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 获取推流状态
   *
   * 查询正在进行的推流任务的实时状态，
   * 包括在线观众数、当前码率、已推流时长等。
   *
   * @param streamId 推流任务 ID
   * @returns 推流状态详情
   */
  async getPushStatus(streamId: string): Promise<{
    streamId: string;
    status: 'idle' | 'pushing' | 'error' | 'stopped';
    onlineViewers: number;
    bitrateKbps: number;
    fps: number;
    uptimeSec: number;
    totalPushBytes: number;
    platforms: string[];
    lastHeartbeat: Date;
  }> {
    const activePush = this.activePushes.get(streamId);

    if (!activePush && !this.isMockMode) {
      // 查询数据库中的历史记录
      const record = await this.prisma.aiTvStreamPush.findFirst({
        where: { /* streamId 字段 */ status: { in: ['pushing', 'stopped'] } },
      });
      if (!record) {
        throw new Error('推流任务不存在');
      }
      return {
        streamId,
        status: record.status as any,
        onlineViewers: 0,
        bitrateKbps: 0,
        fps: 0,
        uptimeSec: record.uptimeSec,
        totalPushBytes: Number(record.totalPushBytes),
        platforms: [],
        lastHeartbeat: record.updatedAt,
      };
    }

    const uptimeSec = activePush
      ? Math.floor((Date.now() - activePush.startedAt.getTime()) / 1000)
      : 0;

    // Mock 模式返回模拟数据
    return {
      streamId,
      status: activePush ? 'pushing' : 'stopped',
      onlineViewers: this.isMockMode ? Math.floor(Math.random() * 500) + 10 : 0,
      bitrateKbps: this.isMockMode ? 3800 + Math.floor(Math.random() * 400) : 0,
      fps: this.isMockMode ? 30 : 0,
      uptimeSec,
      totalPushBytes: Math.floor(uptimeSec * 500000),
      platforms: activePush?.platforms || [],
      lastHeartbeat: new Date(),
    };
  }

  /**
   * 获取推流统计数据
   *
   * 按日期范围查询推流的观看人数、点赞、评论、分享等数据。
   *
   * @param streamId 推流任务 ID
   * @param dateRange 日期范围 { from, to }
   * @returns 统计数据
   */
  async getStreamStats(
    streamId: string,
    dateRange?: { from: string; to: string }
  ): Promise<{
    streamId: string;
    dateRange: { from: string; to: string };
    totalViewers: number;
    peakViewers: number;
    avgViewers: number;
    totalLikes: number;
    totalComments: number;
    totalShares: number;
    newFollowers: number;
    totalGiftRevenue: number;
    durationMin: number;
  }> {
    const to = dateRange?.to || new Date().toISOString();
    const from = dateRange?.from || new Date(Date.now() - 7 * 86400000).toISOString();

    // 从数据库查询相关统计
    const logs = await this.prisma.aiTvBroadcastLog.findMany({
      where: {
        pushId: { gt: 0 }, // 实际按 streamId 关联查询
        startedAt: { gte: new Date(from), lte: new Date(to) },
      },
    });

    const totalViewers = logs.reduce((sum, log) => sum + log.viewerPeak, 0);
    const peakViewers = logs.reduce((max, log) => Math.max(max, log.viewerPeak), 0);
    const avgViewers =
      logs.length > 0
        ? Math.round(logs.reduce((sum, log) => sum + (log.viewerAvg || 0), 0) / logs.length)
        : 0;
    const durationMin = Math.round(logs.reduce((sum, log) => sum + log.durationSec, 0) / 60);

    return {
      streamId,
      dateRange: { from, to },
      totalViewers,
      peakViewers,
      avgViewers,
      totalLikes: this.isMockMode ? Math.floor(Math.random() * 10000) : 0,
      totalComments: this.isMockMode ? Math.floor(Math.random() * 3000) : 0,
      totalShares: this.isMockMode ? Math.floor(Math.random() * 500) : 0,
      newFollowers: this.isMockMode ? Math.floor(Math.random() * 200) : 0,
      totalGiftRevenue: this.isMockMode ? parseFloat((Math.random() * 5000).toFixed(2)) : 0,
      durationMin,
    };
  }

  // ==================== 直播间管理 ====================

  /**
   * 创建直播间
   *
   * 在指定平台上创建新的直播间配置。
   *
   * @param config 直播间配置
   * @returns 创建的直播间信息
   */
  async createLiveRoom(config: {
    platformId: string;
    title: string;
    coverUrl?: string;
    description?: string;
    anchorName?: string;
    category?: string;
  }): Promise<any> {
    this.logger.log(`创建直播间 | 平台=${config.platformId} | 标题=${config.title}`);

    // 验证平台是否存在
    const platform = await this.prisma.livePlatform.findUnique({
      where: { id: Number(config.platformId) },
    });
    if (!platform) {
      throw new Error(`平台不存在: ${config.platformId}`);
    }

    const room = await this.prisma.liveRoom.create({
      data: {
        platformId: Number(config.platformId),
        roomId: `room_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
        title: config.title,
        coverUrl: config.coverUrl,
        description: config.description,
        anchorName: config.anchorName,
        category: config.category,
        status: 'offline',
        likeCount: 0,
        commentCount: 0,
        shareCount: 0,
        giftAmount: 0,
      },
    });

    return room;
  }

  /**
   * 更新直播间信息
   *
   * @param roomId 直播间 ID
   * @param data 更新数据
   * @returns 更新后的直播间
   */
  async updateLiveRoom(roomId: number, data: Record<string, any>): Promise<any> {
    const existing = await this.prisma.liveRoom.findUnique({ where: { id: roomId } });
    if (!existing) {
      throw new Error('直播间不存在');
    }

    return this.prisma.liveRoom.update({
      where: { id: roomId },
      data,
    });
  }

  /**
   * 获取直播间列表
   *
   * @param status 可选的状态过滤
   * @returns 直播间列表
   */
  async getLiveRoomList(status?: string): Promise<any[]> {
    const where: any = {};
    if (status) where.status = status;

    return this.prisma.liveRoom.findMany({
      where,
      include: {
        platform: { select: { id: true, name: true, displayName: true, icon: true } },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  /**
   * 一键多平台推流
   *
   * 同时向多个平台发起推流任务，适用于 AI 电视新闻的多平台分发场景。
   *
   * @param sourceUrl 视频源地址
   * @param platforms 目标平台列表
   * @param options 可选参数（分辨率、码率、标题等）
   * @returns 各平台推流结果
   */
  async startMultiPlatformPush(
    sourceUrl: string,
    platforms: string[],
    options?: {
      resolution?: string;
      bitrate?: number;
      title?: string;
    }
  ): Promise<{
    mainStreamId: string;
    results: Array<{
      platform: string;
      streamId: string;
      pushUrl: string;
      status: string;
    }>;
  }> {
    this.logger.log(`一键多平台推流 | 源=${sourceUrl} | 平台=${platforms.join(',')}`);

    const mainStreamId = `multi_${Date.now()}`;
    const results: any[] = [];

    for (const platform of platforms) {
      try {
        const result = await this.startPush({
          sourceUrl,
          platforms: [platform],
          resolution: options?.resolution,
          bitrate: options?.bitrate,
          title: `${options?.title || ''} [${platform}]`,
        });

        results.push({
          platform,
          streamId: result.streamId,
          pushUrl: result.pushAddresses[platform] || Object.values(result.pushAddresses)[0] || '',
          status: 'success',
        });
      } catch (error) {
        this.logger.error(`${platform} 平台推流失败: ${(error as Error).message}`);
        results.push({
          platform,
          streamId: '',
          pushUrl: '',
          status: 'error',
          error: (error as Error).message,
        });
      }
    }

    return { mainStreamId, results };
  }

  /**
   * 设置推流录制
   *
   * 配置对指定推流进行录制保存。
   *
   * @param streamId 推流 ID
   * @param config 录制配置
   * @returns 录制设置结果
   */
  async recordStream(
    streamId: string,
    config?: {
      format?: string;
      quality?: string;
      autoStart?: boolean;
    }
  ): Promise<{ success: boolean; recordingId: string; message: string }> {
    this.logger.log(`设置推流录制 | streamId=${streamId} | 格式=${config?.format || 'mp4'}`);
    // TODO: 调用火山引擎录制 API
    return {
      success: true,
      recordingId: `rec_${streamId}_${Date.now()}`,
      message: `录制已${config?.autoStart !== false ? '开启' : '配置'}，格式: ${config?.format || 'mp4'}`,
    };
  }

  /**
   * 获取录制文件列表
   *
   * @param streamId 推流 ID
   * @returns 录制文件列表
   */
  async getRecordingList(streamId: string): Promise<
    Array<{
      recordingId: string;
      fileUrl: string;
      fileSize: number;
      durationSec: number;
      createdAt: Date;
    }>
  > {
    // TODO: 查询火山引擎录制文件列表或本地存储
    return [];
  }

  // ==================== 私有辅助方法 ====================

  /**
   * 构建各平台推流地址
   */
  private buildPushAddresses(streamId: string, platforms: string[]): Record<string, string> {
    const addresses: Record<string, string> = {};

    for (const platform of platforms) {
      switch (platform) {
        case 'douyin':
          addresses.douyin = `rtmp://push.douyin.com/live/${streamId}?secret=xxx`;
          break;
        case 'video_account':
          addresses.video_account = `rtmp://push.wechat.qq.com/live/${streamId}`;
          break;
        case 'kuaishou':
          addresses.kuaishou = `rtmp://push.kuaishou.com/live/${streamId}`;
          break;
        case 'website_hls':
          addresses.website_hls = `https://live.smyweb3.local/hls/${streamId}/index.m3u8`;
          break;
        case 'app':
          addresses.app = `rtmp://push.smyweb3.local/live/${streamId}`;
          break;
        default:
          addresses[platform] = `rtmp://push.smyweb3.local/${platform}/${streamId}`;
      }
    }

    return addresses;
  }

  /**
   * 生成 Mock 推流启动结果
   */
  private generateMockPushStart(streamId: string, platforms: string[], config: any) {
    const pushAddresses = this.buildPushAddresses(streamId, platforms);

    return {
      streamId,
      pushAddresses,
      status: 'pushing',
      startedAt: new Date(),
    };
  }
}
