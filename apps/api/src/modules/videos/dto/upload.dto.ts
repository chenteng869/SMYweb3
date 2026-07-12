import { IsOptional, IsString, IsArray, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';

/** 视频上传 DTO */
export class VideoUploadDto {
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  category?: string;

  @IsOptional()
  @IsString()
  tags?: string;
}

/** 视频转码 DTO */
export class TranscodeDto {
  @IsOptional()
  @IsString()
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
