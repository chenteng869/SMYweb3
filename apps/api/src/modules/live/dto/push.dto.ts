import { IsString, IsOptional, IsArray, IsNumber, Min, Max, IsObject, IsIn } from 'class-validator';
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
  @ApiProperty({ description: '推流源地址' })
  @IsString()
  sourceUrl: string;

  @ApiPropertyOptional({ description: '推流目标平台列表', enum: PUSH_PLATFORMS })
  @IsOptional()
  @IsArray()
  @IsIn([...PUSH_PLATFORMS], { each: true })
  platforms?: string[];

  @ApiPropertyOptional({ description: '推流分辨率', enum: PUSH_RESOLUTIONS })
  @IsOptional()
  @IsIn([...PUSH_RESOLUTIONS])
  resolution?: string;

  @ApiPropertyOptional({ description: '码率（kbps）' })
  @IsOptional()
  @IsNumber()
  @Min(500)
  @Max(20000)
  @Type(() => Number)
  bitrate?: number;

  @ApiPropertyOptional({ description: '推流标题' })
  @IsOptional()
  @IsString()
  title?: string;
}

/** 创建直播间请求 DTO */
export class CreateLiveRoomDto {
  @ApiProperty({ description: '平台 ID' })
  @IsString()
  platformId: string;

  @ApiProperty({ description: '直播间标题' })
  @IsString()
  title: string;

  @ApiPropertyOptional({ description: '封面 URL' })
  @IsOptional()
  @IsString()
  coverUrl?: string;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '主播名称' })
  @IsOptional()
  @IsString()
  anchorName?: string;

  @ApiPropertyOptional({ description: '分类' })
  @IsOptional()
  @IsString()
  category?: string;
}

/** 更新直播间请求 DTO */
export class UpdateLiveRoomDto {
  @ApiPropertyOptional({ description: '标题' })
  @IsOptional()
  @IsString()
  title?: string;

  @ApiPropertyOptional({ description: '封面 URL' })
  @IsOptional()
  @IsString()
  coverUrl?: string;

  @ApiPropertyOptional({ description: '描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '主播名称' })
  @IsOptional()
  @IsString()
  anchorName?: string;

  @ApiPropertyOptional({ description: '分类' })
  @IsOptional()
  @IsString()
  category?: string;

  @ApiPropertyOptional({ description: '设置' })
  @IsOptional()
  @IsObject()
  settings?: Record<string, any>;
}

/** 多平台推流请求 DTO */
export class MultiPlatformPushDto {
  @ApiProperty({ description: '推流源地址' })
  @IsString()
  sourceUrl: string;

  @ApiProperty({ description: '推流目标平台列表', enum: PUSH_PLATFORMS })
  @IsArray()
  @IsIn([...PUSH_PLATFORMS], { each: true })
  platforms: string[];

  @ApiPropertyOptional({ description: '推流分辨率', enum: PUSH_RESOLUTIONS })
  @IsOptional()
  @IsIn([...PUSH_RESOLUTIONS])
  resolution?: string;

  @ApiPropertyOptional({ description: '码率（kbps）' })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  bitrate?: number;

  @ApiPropertyOptional({ description: '推流标题' })
  @IsOptional()
  @IsString()
  title?: string;
}
