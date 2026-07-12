import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { exec, execFileSync } from 'child_process';
import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';

/** 视频信息 */
export interface VideoInfo {
  duration: number;
  width: number;
  height: number;
  bitrate: number;
  codec: string;
}

/** HLS 转码结果 */
export interface HLSTranscodeResult {
  masterPlaylist: string;
  variants: QualityVariant[];
}

/** 清晰度变体 */
export interface QualityVariant {
  quality: string;
  resolution: string;
  url: string;
  bandwidth: number;
}

/** 预设清晰度配置 */
const QUALITY_PRESETS: Record<
  string,
  { resolution: string; width: number; height: number; bitrate: string }
> = {
  '360p': { resolution: '640x360', width: 640, height: 360, bitrate: '800k' },
  '480p': { resolution: '854x480', width: 854, height: 480, bitrate: '1400k' },
  '720p': { resolution: '1280x720', width: 1280, height: 720, bitrate: '2800k' },
  '1080p': { resolution: '1920x1080', width: 1920, height: 1080, bitrate: '5000k' },
};

@Injectable()
export class VideoTranscodeService implements OnModuleInit {
  private readonly logger = new Logger(VideoTranscodeService.name);
  private ffmpegAvailable = false;

  async onModuleInit(): Promise<void> {
    this.ffmpegAvailable = await this.checkFFmpeg();
    if (this.ffmpegAvailable) {
      this.logger.log('FFmpeg 已检测到，转码功能可用');
    } else {
      this.logger.warn('FFmpeg 未安装或不在 PATH 中，转码功能将跳过（开发环境可忽略）');
    }
  }

  /** 检测 FFmpeg 是否可用 */
  private async checkFFmpeg(): Promise<boolean> {
    return new Promise((resolve) => {
      exec('ffmpeg -version', (error) => {
        resolve(!error);
      });
    });
  }

  /**
   * 使用 ffprobe 获取视频信息（duration/resolution/bitrate/codec）
   * @param filePath 视频文件绝对路径
   * @returns 视频元信息
   */
  async getVideoInfo(filePath: string): Promise<VideoInfo> {
    if (!this.ffmpegAvailable) {
      this.logger.warn('FFmpeg 不可用，返回默认视频信息');
      return { duration: 0, width: 1280, height: 720, bitrate: 2500000, codec: 'unknown' };
    }

    try {
      const output = execFileSync(
        'ffprobe',
        ['-v', 'quiet', '-print_format', 'json', '-show_format', '-show_streams', filePath],
        { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 }
      );

      const data = JSON.parse(output);
      const videoStream = data.streams?.find((s: any) => s.codec_type === 'video');
      const format = data.format || {};

      return {
        duration: parseFloat(format.duration || videoStream?.duration || '0'),
        width: videoStream?.width || 1280,
        height: videoStream?.height || 720,
        bitrate: parseInt(format.bit_rate || videoStream?.bit_rate || '2500000'),
        codec: videoStream?.codec_name || 'unknown',
      };
    } catch (err) {
      this.logger.error(`获取视频信息失败: ${(err as Error).message}`);
      throw new Error(`无法读取视频文件信息，请确认文件有效且已安装 FFmpeg`);
    }
  }

  /**
   * 从视频截取缩略图
   * @param inputPath 输入视频路径
   * @param outputPath 输出图片路径
   * @param timeOffset 截取时间点（默认第3秒）
   * @param size 输出尺寸（默认 1280x720）
   */
  async generateThumbnail(
    inputPath: string,
    outputPath: string,
    timeOffset: string = '00:00:03',
    size: string = '1280x720'
  ): Promise<void> {
    if (!this.ffmpegAvailable) {
      this.logger.warn('FFmpeg 不可用，跳过缩略图生成');
      return;
    }

    try {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-ss',
          timeOffset,
          '-i',
          inputPath,
          '-vframes',
          '1',
          '-q:v',
          '2',
          '-vf',
          `scale=${size}:force_original_aspect_ratio=decrease,pad=${size}:(ow-iw)/2:(oh-ih)/2:black`,
          outputPath,
        ],
        { encoding: 'utf-8', maxBuffer: 50 * 1024 * 1024 }
      );

      this.logger.log(`缩略图已生成: ${outputPath}`);
    } catch (err) {
      this.logger.error(`生成缩略图失败: ${(err as Error).message}`);
      throw new Error(`缩略图生成失败: ${(err as Error).message}`);
    }
  }

  /**
   * 转码为 HLS 多清晰度格式
   * @param inputPath 输入视频路径
   * @param outputDir 输出目录
   * @param qualities 目标清晰度列表
   * @returns master playlist 路径和各变体列表
   */
  async transcodeToHLS(
    inputPath: string,
    outputDir: string,
    qualities: string[] = ['480p', '720p', '1080p']
  ): Promise<HLSTranscodeResult> {
    if (!this.ffmpegAvailable) {
      this.logger.warn('FFmpeg 不可用，跳过 HLS 转码');
      return {
        masterPlaylist: '',
        variants: qualities.map((q) => ({
          quality: q,
          resolution: QUALITY_PRESETS[q]?.resolution || '854x480',
          url: '',
          bandwidth: parseInt(QUALITY_PRESETS[q]?.bitrate || '1400k') * 1000,
        })),
      };
    }

    const variants: QualityVariant[] = [];
    const variantPlaylists: string[] = [];

    for (const quality of qualities) {
      const preset = QUALITY_PRESETS[quality];
      if (!preset) {
        this.logger.warn(`未知清晰度: ${quality}，已跳过`);
        continue;
      }

      const variantDir = join(outputDir, quality);
      const playlistPath = join(variantDir, 'index.m3u8');

      try {
        mkdirSync(variantDir, { recursive: true });
        execFileSync(
          'ffmpeg',
          [
            '-y',
            '-i',
            inputPath,
            '-c:v',
            'libx264',
            '-b:v',
            preset.bitrate,
            '-maxrate',
            `${parseInt(preset.bitrate) * 1.4}k`,
            '-bufsize',
            `${parseInt(preset.bitrate) * 2}k`,
            '-vf',
            `scale=${preset.width}:${preset.height}`,
            '-c:a',
            'aac',
            '-b:a',
            '128k',
            '-ar',
            '48000',
            '-ac',
            '2',
            '-f',
            'hls',
            '-hls_time',
            '6',
            '-hls_list_size',
            '0',
            '-hls_segment_filename',
            join(variantDir, 'segment_%03d.ts'),
            '-start_number',
            '0',
            playlistPath,
          ],
          { encoding: 'utf-8', timeout: 600_000, maxBuffer: 100 * 1024 * 1024 }
        );

        variants.push({
          quality,
          resolution: preset.resolution,
          url: playlistPath,
          bandwidth: parseInt(preset.bitrate) * 1000,
        });
        variantPlaylists.push(playlistPath);

        this.logger.log(`HLS 转码完成 [${quality}]: ${playlistPath}`);
      } catch (err) {
        this.logger.error(`HLS 转码失败 [${quality}]: ${(err as Error).message}`);
      }
    }

    // 生成 Master Playlist
    const masterPlaylistPath = join(outputDir, 'master.m3u8');
    let masterContent = '#EXTM3U\n#EXT-X-VERSION:3\n';

    for (let i = 0; i < variants.length; i++) {
      const v = variants[i];
      const relativePath = variantPlaylists[i].replace(outputDir + '/', '');
      masterContent += `#EXT-X-STREAM-INF:BANDWIDTH=${v.bandwidth},RESOLUTION=${v.resolution}\n${relativePath}\n`;
    }

    if (!existsSync(outputDir)) {
      mkdirSync(outputDir, { recursive: true });
    }
    require('fs').writeFileSync(masterPlaylistPath, masterContent, 'utf-8');

    this.logger.log(`Master Playlist 已生成: ${masterPlaylistPath}`);

    return {
      masterPlaylist: masterPlaylistPath,
      variants,
    };
  }

  /**
   * 转码为 MP4 单文件（备用方案）
   * @param inputPath 输入视频路径
   * @param outputPath 输出 MP4 路径
   * @param resolution 目标分辨率（如 '720p'）
   * @returns 输出文件路径
   */
  async transcodeToMP4(
    inputPath: string,
    outputPath: string,
    resolution: string = '720p'
  ): Promise<string> {
    if (!this.ffmpegAvailable) {
      this.logger.warn('FFmpeg 不可用，跳过 MP4 转码');
      return inputPath;
    }

    const preset = QUALITY_PRESETS[resolution] || QUALITY_PRESETS['720p'];

    try {
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-i',
          inputPath,
          '-c:v',
          'libx264',
          '-b:v',
          preset.bitrate,
          '-vf',
          `scale=${preset.width}:${preset.height}`,
          '-c:a',
          'aac',
          '-b:a',
          '128k',
          '-movflags',
          '+faststart',
          outputPath,
        ],
        { encoding: 'utf-8', timeout: 600_000, maxBuffer: 100 * 1024 * 1024 }
      );

      this.logger.log(`MP4 转码完成 [${resolution}]: ${outputPath}`);
      return outputPath;
    } catch (err) {
      this.logger.error(`MP4 转码失败: ${(err as Error).message}`);
      throw new Error(`MP4 转码失败: ${(err as Error).message}`);
    }
  }

  /** 获取可用的清晰度列表 */
  getAvailableQualities(): string[] {
    return Object.keys(QUALITY_PRESETS);
  }

  /** 获取预设配置 */
  getQualityPreset(quality: string): (typeof QUALITY_PRESETS)[string] | undefined {
    return QUALITY_PRESETS[quality];
  }
}
