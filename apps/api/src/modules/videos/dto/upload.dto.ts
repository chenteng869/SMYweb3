import { IsOptional, IsString, IsArray, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/** 视频上传 DTO */
export class VideoUploadDto {
  @ApiPropertyOptional({
    description: '视频标题（≤200 字符）',
    example: '产品介绍 2026 春季版',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    description: '视频简介（≤5000 字符）',
    example: '本视频介绍 WOPC 平台 2026 春季新功能...',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: '视频分类',
    example: 'tutorial',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @ApiPropertyOptional({
    description: '标签列表（JSON 字符串或逗号分隔）',
    example: '["wopc","startup","tutorial"]',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  tags?: string;
}

/** 视频转码 DTO */
export class TranscodeDto {
  @ApiPropertyOptional({
    description: '转码清晰度列表（逗号分隔），如 "360p,720p,1080p"',
    example: '720p,1080p',
    maxLength: 100,
  })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  qualities?: string;
}

/** 视频播放信息响应 */
export interface PlayInfoResponse {
  id: number;
  title: string;
  videoUrl: string;
  thumbnailUrl: string | null;
  duration: number;
  qualities: QualityVariant[];
  status: string;
}

/** 清晰度变体 */
export interface QualityVariant {
  quality: string;
  url: string;
  resolution: string;
}

/** 上传成功响应 */
export interface UploadResponse {
  id: number;
  videoUrl: string;
  thumbnailUrl: string | null;
  duration: number;
  title: string;
  status: string;
}
