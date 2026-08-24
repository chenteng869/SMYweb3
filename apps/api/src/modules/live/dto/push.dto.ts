import { IsString, IsOptional, IsArray, IsNumber, Min, Max, IsObject, IsIn, MaxLength, ArrayMinSize, ArrayMaxSize } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 推流分辨率 */
export const PUSH_RESOLUTIONS = ['720p', '1080p', '2k', '4k'] as const;
export type PushResolution = (typeof PUSH_RESOLUTIONS)[number];

/** 推流目标平台 */
export const PUSH_PLATFORMS = [
  'douyin',
  'video_account',
  'kuaishou',
  'website_hls',
  'app',
] as const;
export type PushPlatform = (typeof PUSH_PLATFORMS)[number];

/** 开始推流请求 DTO */
export class StartPushDto {
  @ApiProperty({
    description: '推流源地址（RTMP/HTTP-FLV/HLS URL）',
    example: 'rtmp://live.wopc.com/live/stream-key-001',
    pattern: '^(rtmp|http)s?://[^\\s]+$',
    minLength: 8,
    maxLength: 500,
  })
  @IsString()
  @MaxLength(500)
  sourceUrl: string;

  @ApiPropertyOptional({
    description: '推流目标平台列表',
    enum: PUSH_PLATFORMS,
    example: ['douyin', 'kuaishou'],
    type: [String],
  })
  @IsOptional()
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsIn([...PUSH_PLATFORMS], { each: true })
  platforms?: string[];

  @ApiPropertyOptional({
    description: '推流分辨率',
    enum: PUSH_RESOLUTIONS,
    example: '1080p',
  })
  @IsOptional()
  @IsIn([...PUSH_RESOLUTIONS])
  resolution?: string;

  @ApiPropertyOptional({
    description: '码率（kbps，500-20000）',
    example: 4000,
    minimum: 500,
    maximum: 20000,
  })
  @IsOptional()
  @IsNumber()
  @Min(500)
  @Max(20000)
  @Type(() => Number)
  bitrate?: number;

  @ApiPropertyOptional({
    description: '推流标题',
    example: 'WOPC 2026 春季发布会',
    minLength: 1,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @Min(1)
  @MaxLength(200)
  title?: string;
}

/** 创建直播间请求 DTO */
export class CreateLiveRoomDto {
  @ApiProperty({
    description: '平台 ID',
    example: 'plf_douyin_001',
    minLength: 1,
    maxLength: 64,
  })
  @IsString()
  @MaxLength(64)
  platformId: string;

  @ApiProperty({
    description: '直播间标题',
    example: 'WOPC 创业家平台发布会',
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @Min(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({
    description: '封面 URL',
    example: 'https://cdn.wopc.com/cover/2026-08-24/cover-001.jpg',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverUrl?: string;

  @ApiPropertyOptional({
    description: '直播间描述',
    example: '本场直播将介绍 2026 春季新功能并解答用户问题',
    minLength: 1,
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: '主播名称',
    example: 'WOPC 小助手',
    minLength: 1,
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  anchorName?: string;

  @ApiPropertyOptional({
    description: '分类',
    example: 'tech',
    minLength: 1,
    maxLength: 32,
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  category?: string;
}

/** 更新直播间请求 DTO */
export class UpdateLiveRoomDto {
  @ApiPropertyOptional({
    description: '新标题',
    example: 'WOPC 创业家平台发布会 (调整后)',
    minLength: 1,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    description: '新封面 URL',
    example: 'https://cdn.wopc.com/cover/2026-08-24/cover-002.jpg',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  coverUrl?: string;

  @ApiPropertyOptional({
    description: '新描述',
    example: '更新后的直播简介',
    minLength: 1,
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: '新主播名称',
    example: 'WOPC 主理人',
    minLength: 1,
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  anchorName?: string;

  @ApiPropertyOptional({
    description: '新分类',
    example: 'business',
    minLength: 1,
    maxLength: 32,
  })
  @IsOptional()
  @IsString()
  @MaxLength(32)
  category?: string;

  @ApiPropertyOptional({
    description: '直播间设置（自定义配置）',
  })
  @IsOptional()
  @IsObject()
  settings?: Record<string, any>;
}

/** 多平台推流请求 DTO */
export class MultiPlatformPushDto {
  @ApiProperty({
    description: '推流源地址（RTMP/HTTP-FLV/HLS URL）',
    example: 'rtmp://live.wopc.com/live/stream-key-001',
    pattern: '^(rtmp|http)s?://[^\\s]+$',
    minLength: 8,
    maxLength: 500,
  })
  @IsString()
  @MaxLength(500)
  sourceUrl: string;

  @ApiProperty({
    description: '推流目标平台列表（≥1 个）',
    enum: PUSH_PLATFORMS,
    example: ['douyin', 'kuaishou', 'video_account'],
    type: [String],
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(5)
  @IsIn([...PUSH_PLATFORMS], { each: true })
  platforms: string[];

  @ApiPropertyOptional({
    description: '推流分辨率',
    enum: PUSH_RESOLUTIONS,
    example: '1080p',
  })
  @IsOptional()
  @IsIn([...PUSH_RESOLUTIONS])
  resolution?: string;

  @ApiPropertyOptional({
    description: '码率（kbps，500-20000）',
    example: 6000,
    minimum: 500,
    maximum: 20000,
  })
  @IsOptional()
  @IsNumber()
  @Min(500)
  @Max(20000)
  @Type(() => Number)
  bitrate?: number;

  @ApiPropertyOptional({
    description: '推流标题',
    example: 'WOPC 多平台同步直播',
    minLength: 1,
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;
}
