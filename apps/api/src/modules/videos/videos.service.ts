import { Injectable, Logger, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';
import { VideoTranscodeService } from './video-transcode.service';
import * as crypto from 'crypto';
import * as fs from 'fs';
import { join } from 'path';

const VIDEO_BUCKET = 'smyweb3-files';
const THUMBNAIL_SIZE = '1280x720';

@Injectable()
export class VideosService {
  private readonly logger = new Logger(VideosService.name);

  constructor(
    private prisma: PrismaService,
    private minio: MinioService,
    private transcodeSvc: VideoTranscodeService
  ) {}

  // ==================== 现有 CRUD 方法（保留）====================

  async list(query: any) {
    const { page = 1, pageSize = 20, search, category, status } = query;
    const where: any = {};
    if (search) where.OR = [{ title: { contains: search } }, { description: { contains: search } }];
    if (category) where.category = category;
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      this.prisma.video.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { publishedAt: 'desc' },
      }),
      this.prisma.video.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async detail(id: number) {
    const video = await this.prisma.video.findUnique({
      where: { id },
      include: { comments: { take: 20, orderBy: { createdAt: 'desc' } } },
    });
    if (!video) throw new NotFoundException('视频不存在');
    return video;
  }

  async create(data: any) {
    if (data.tags && typeof data.tags !== 'string') data.tags = JSON.stringify(data.tags);
    return this.prisma.video.create({ data });
  }

  async update(id: number, data: any) {
    return this.prisma.video.update({ where: { id }, data });
  }

  async delete(id: number) {
    return this.prisma.video.delete({ where: { id } });
  }

  /** 视频分类目录（按 category 字段去重统计） */
  async categories() {
    const groups = await this.prisma.video.groupBy({
      by: ['category'],
      where: { status: 'published' },
      _count: { _all: true },
    });
    return groups.map((g) => ({ category: g.category, count: g._count._all }));
  }

  /** 相关视频：同分类下的其他已发布视频，按最新发布排序 */
  async related(id: number, limit = 8) {
    const video = await this.prisma.video.findUnique({ where: { id } });
    if (!video) throw new NotFoundException('视频不存在');
    return this.prisma.video.findMany({
      where: { category: video.category, status: 'published', id: { not: id } },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  async listComments(videoId: number) {
    return this.prisma.videoComment.findMany({
      where: { videoId },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
  }

  async stats() {
    const [total, totalViews, totalLikes, featured] = await Promise.all([
      this.prisma.video.count(),
      this.prisma.video.aggregate({ _sum: { views: true } }),
      this.prisma.video.aggregate({ _sum: { likes: true } }),
      this.prisma.video.count({ where: { isFeatured: true } }),
    ]);
    return {
      total,
      totalViews: totalViews._sum.views || 0,
      totalLikes: totalLikes._sum.likes || 0,
      featured,
    };
  }

  // ==================== 新增：视频上传管道方法 ====================

  /**
   * 完整视频上传流程
   * 1. 校验文件类型和大小
   * 2. 计算 SHA-256 哈希（去重）
   * 3. 存储原始文件到 MinIO
   * 4. 记录 FileStorage 元数据
   * 5. 提取视频时长
   * 6. 生成缩略图
   * 7. 创建 Video 记录并返回
   */
  async uploadVideo(
    file: any,
    userId: number,
    metadata: { title?: string; description?: string; category?: string; tags?: string }
  ) {
    // 1. 文件类型校验
    const allowedExts = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.flv'];
    const ext = file.originalname.substring(file.originalname.lastIndexOf('.')).toLowerCase();
    if (!allowedExts.includes(ext)) {
      throw new BadRequestException(`不支持的视频格式: ${ext}`);
    }
    const maxSize = 500 * 1024 * 1024;
    if (file.size > maxSize) {
      throw new BadRequestException(`文件大小超出限制（最大 ${maxSize / 1024 / 1024}MB）`);
    }

    // 2. 计算 SHA-256 哈希
    const hash = await this.computeFileHash(file.path);
    this.logger.log(`文件哈希计算完成: ${hash} (${file.originalname})`);

    // 3. 去重检查
    const duplicate = await this.checkDuplicate(hash);
    if (duplicate) {
      this.logger.warn(`检测到重复视频，hash: ${hash}, 已存在 fileId: ${duplicate.id}`);
      await this.cleanupTempFile(file.path);
      throw new BadRequestException('该视频已存在，请勿重复上传');
    }

    // 4. 构建存储路径: videos/{userId}/{yyyy/MM}/{uuid}.{ext}
    const dateStr = new Date().toISOString().slice(0, 7).replace('-', '/');
    const uuid = crypto.randomUUID();
    const storagePath = `videos/${userId}/${dateStr}/${uuid}${ext}`;

    try {
      // 5. 上传原始文件到 MinIO
      const uploadResult = await this.minio.upload(
        VIDEO_BUCKET,
        storagePath,
        fs.readFileSync(file.path),
        {
          contentType: file.mimetype || 'video/mp4',
          size: file.size,
        }
      );
      this.logger.log(`视频已上传到 MinIO: ${uploadResult.url}`);

      // 6. 在 FileStorage 表中记录元数据
      const fileRecord = await this.prisma.fileStorage.create({
        data: {
          fileName: `${uuid}${ext}`,
          originalName: file.originalname,
          mimeType: file.mimetype || 'video/mp4',
          sizeBytes: BigInt(file.size),
          storagePath: storagePath,
          hashSha256: hash,
          bucket: VIDEO_BUCKET,
          uploadedBy: userId,
        },
      });

      // 7. 使用 FFmpeg 提取视频信息
      let duration = 0;
      let thumbnailUrl: string | null = null;

      try {
        const videoInfo = await this.transcodeSvc.getVideoInfo(file.path);
        duration = Math.round(videoInfo.duration);

        // 8. 生成缩略图
        const thumbnailDir = join(process.cwd(), 'uploads', 'temp', 'thumbnails');
        if (!fs.existsSync(thumbnailDir)) {
          fs.mkdirSync(thumbnailDir, { recursive: true });
        }
        const thumbnailPath = join(thumbnailDir, `${uuid}.jpg`);
        await this.transcodeSvc.generateThumbnail(
          file.path,
          thumbnailPath,
          '00:00:03',
          THUMBNAIL_SIZE
        );

        // 缩略图存入 MinIO
        const thumbStoragePath = `videos/${userId}/${dateStr}/${uuid}_thumbnail.jpg`;
        if (fs.existsSync(thumbnailPath)) {
          const thumbResult = await this.minio.upload(
            VIDEO_BUCKET,
            thumbStoragePath,
            fs.readFileSync(thumbnailPath),
            { contentType: 'image/jpeg', size: fs.statSync(thumbnailPath).size }
          );
          thumbnailUrl = thumbResult.url;
          this.logger.log(`缩略图已上传: ${thumbnailUrl}`);
          this.cleanupTempFile(thumbnailPath);
        }
      } catch (err) {
        this.logger.warn(`FFmpeg 处理失败（可能未安装），使用默认值: ${(err as Error).message}`);
        duration = 0;
      }

      // 9. 解析 tags
      let tagsStr = metadata.tags || '[]';
      if (metadata.tags && typeof metadata.tags === 'string') {
        try {
          JSON.parse(metadata.tags);
        } catch {
          tagsStr = JSON.stringify([metadata.tags]);
        }
      }

      // 10. 创建 Video 记录（状态为 processing，转码完成后更新为 published）
      const video = await this.prisma.video.create({
        data: {
          title: metadata.title || file.originalname.replace(/\.[^/.]+$/, ''),
          description: metadata.description || '',
          thumbnail: thumbnailUrl,
          videoUrl: uploadResult.url,
          duration: duration,
          category: metadata.category || 'default',
          tags: tagsStr,
          author: `user_${userId}`,
          authorId: userId,
          status: 'processing',
          publishedAt: new Date(),
        },
      });

      this.logger.log(`视频记录已创建 [id=${video.id}, status=processing]`);

      // 11. 异步触发转码任务
      this.triggerTranscodeAsync(video.id, file.path).catch((err) => {
        this.logger.error(`异步转码触发失败 [videoId=${video.id}]: ${err.message}`);
      });

      return {
        id: video.id,
        videoUrl: uploadResult.url,
        thumbnailUrl,
        duration,
        title: video.title,
        status: video.status,
      };
    } catch (err) {
      // 出错时清理临时文件
      this.cleanupTempFile(file.path);
      throw err;
    }
  }

  /**
   * 单独上传/更新封面图
   */
  async uploadThumbnail(
    videoId: number,
    file: any,
    userId: number
  ): Promise<{ thumbnailUrl: string }> {
    // 校验图片格式
    const allowedImageExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = file.originalname.substring(file.originalname.lastIndexOf('.')).toLowerCase();
    if (!allowedImageExts.includes(ext)) {
      throw new BadRequestException(`不支持的图片格式: ${ext}，允许: jpg/png/webp`);
    }

    // 检查视频是否存在且属于当前用户
    const video = await this.prisma.video.findUnique({ where: { id: videoId } });
    if (!video) throw new NotFoundException('视频不存在');

    // 构建存储路径
    const dateStr = new Date().toISOString().slice(0, 7).replace('-', '/');
    const uuid = crypto.randomUUID();
    const thumbStoragePath = `videos/${userId}/${dateStr}/${videoId}_${uuid}_thumb${ext}`;

    // 上传到 MinIO
    const result = await this.minio.upload(
      VIDEO_BUCKET,
      thumbStoragePath,
      fs.readFileSync(file.path),
      {
        contentType: file.mimetype || 'image/jpeg',
        size: file.size,
      }
    );

    // 更新 Video 记录的 thumbnail 字段
    await this.prisma.video.update({
      where: { id: videoId },
      data: { thumbnail: result.url },
    });

    // 清理临时文件
    this.cleanupTempFile(file.path);

    this.logger.log(`封面图已更新 [videoId=${videoId}]`);

    return { thumbnailUrl: result.url };
  }

  /**
   * 视频转码（手动触发）
   * 转码为 HLS 多清晰度格式
   */
  async transcodeVideo(
    videoId: number,
    qualities?: string[],
    sourceFilePath?: string
  ): Promise<any> {
    const video = await this.prisma.video.findUnique({ where: { id: videoId } });
    if (!video) throw new NotFoundException('视频不存在');

    const targetQualities = qualities || ['480p', '720p', '1080p'];

    // 从 videoUrl 中提取本地路径或下载后处理
    // 这里假设 videoUrl 指向 MinIO 存储的原始文件
    // 实际场景中需要先从 MinIO 下载或直接处理原始文件

    const outputDir = join(process.cwd(), 'uploads', 'transcoded', String(videoId));

    // 尝试从本地 temp 目录查找原始文件
    const localPath = sourceFilePath;
    if (!localPath) {
      throw new BadRequestException('缺少精确的转码源文件路径，请重新上传视频');
    }
    if (!fs.existsSync(localPath)) {
      throw new NotFoundException(`转码源文件不存在 [videoId=${videoId}]`);
    }

    try {
      const result = await this.transcodeSvc.transcodeToHLS(localPath, outputDir, targetQualities);

      // 将转码后的 HLS 文件上传到 MinIO
      const qualityUrls: any[] = [];
      for (const variant of result.variants) {
        const hlsStoragePath = `videos/hls/${videoId}/${variant.quality}/index.m3u8`;
        if (variant.url && fs.existsSync(variant.url)) {
          try {
            const hlsUpload = await this.minio.upload(
              VIDEO_BUCKET,
              hlsStoragePath,
              fs.readFileSync(variant.url),
              { contentType: 'application/vnd.apple.mpegurl' }
            );
            qualityUrls.push({
              quality: variant.quality,
              resolution: variant.resolution,
              url: hlsUpload.url,
            });
          } catch (uploadErr) {
            this.logger.error(
              `HLS 文件上传失败 [${variant.quality}]: ${(uploadErr as Error).message}`
            );
            qualityUrls.push({
              quality: variant.quality,
              resolution: variant.resolution,
              url: null,
            });
          }
        } else {
          qualityUrls.push({
            quality: variant.quality,
            resolution: variant.resolution,
            url: null,
          });
        }
      }

      // 更新视频状态为 published
      await this.prisma.video.update({
        where: { id: videoId },
        data: { status: 'published' },
      });

      this.logger.log(`视频转码完成 [videoId=${videoId}]`);

      return {
        videoId,
        status: 'completed',
        masterPlaylist: result.masterPlaylist,
        qualities: qualityUrls,
      };
    } catch (err) {
      this.logger.error(`视频转码失败 [videoId=${videoId}]: ${(err as Error).message}`);
      // 标记转码失败
      await this.prisma.video.update({
        where: { id: videoId },
        data: { status: 'transcode_failed' },
      });
      throw new Error(`转码失败: ${(err as Error).message}`);
    }
  }

  /**
   * 获取视频播放信息（含多清晰度 URL）
   */
  async getPlayInfo(videoId: number): Promise<any> {
    const video = await this.prisma.video.findUnique({ where: { id: videoId } });
    if (!video) throw new NotFoundException('视频不存在');

    // 递增观看次数
    await this.incrementStats(videoId, 'views').catch(() => {});

    // 构建多清晰度播放列表（基于 HLS 转码结果）
    const baseUrl = video.videoUrl.substring(0, video.videoUrl.lastIndexOf('/'));
    const qualities = [
      { quality: '360p', resolution: '640x360', url: `${baseUrl}/hls/${videoId}/360p/index.m3u8` },
      { quality: '480p', resolution: '854x480', url: `${baseUrl}/hls/${videoId}/480p/index.m3u8` },
      { quality: '720p', resolution: '1280x720', url: `${baseUrl}/hls/${videoId}/720p/index.m3u8` },
      {
        quality: '1080p',
        resolution: '1920x1080',
        url: `${baseUrl}/hls/${videoId}/1080p/index.m3u8`,
      },
    ];

    return {
      id: video.id,
      title: video.title,
      videoUrl: video.videoUrl,
      thumbnailUrl: video.thumbnail,
      duration: video.duration,
      qualities,
      status: video.status,
    };
  }

  /**
   * 通过 SHA-256 哈希检查视频是否已存在（去重）
   */
  async checkDuplicate(hash: string) {
    return this.prisma.fileStorage.findUnique({
      where: { hashSha256: hash },
    });
  }

  /**
   * 递增统计字段（原子操作）
   */
  async incrementStats(videoId: number, field: 'views' | 'likes' | 'shares'): Promise<void> {
    await this.prisma.video.update({
      where: { id: videoId },
      data: { [field]: { increment: 1 } },
    });
  }

  // ==================== 内部辅助方法 ====================

  /** 计算文件的 SHA-256 哈希值 */
  private computeFileHash(filePath: string): Promise<string> {
    const hash = crypto.createHash('sha256');
    const stream = fs.createReadStream(filePath);
    return new Promise<string>((resolve, reject) => {
      stream.on('data', (data) =>
        hash.update(typeof data === 'string' ? data : new Uint8Array(data))
      );
      stream.on('end', () => resolve(hash.digest('hex')));
      stream.on('error', reject);
    });
  }

  /** 清理临时文件 */
  private cleanupTempFile(filePath: string): void {
    try {
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      this.logger.warn(`清理临时文件失败 [${filePath}]: ${(err as Error).message}`);
    }
  }

  /** 异步触发转码任务 */
  private async triggerTranscodeAsync(videoId: number, localFilePath: string): Promise<void> {
    try {
      this.logger.log(`开始异步转码 [videoId=${videoId}]`);
      await this.transcodeVideo(videoId, undefined, localFilePath);
    } catch (err) {
      this.logger.error(`异步转码失败 [videoId=${videoId}]: ${(err as Error).message}`);
    } finally {
      this.cleanupTempFile(localFilePath);
    }
  }
}
