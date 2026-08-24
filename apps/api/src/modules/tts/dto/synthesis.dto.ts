import {
  IsString,
  IsOptional,
  IsNumber,
  Min,
  Max,
  IsArray,
  IsIn,
  MinLength,
  MaxLength,
  ArrayMinSize,
  ArrayMaxSize,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** TTS 音频输出格式 */
export const TTS_FORMATS = ['mp3', 'wav', 'ogg'] as const;
export type TtsFormat = (typeof TTS_FORMATS)[number];

/** TTS 情感风格 */
export const TTS_EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'serious'] as const;
export type TtsEmotion = (typeof TTS_EMOTIONS)[number];

/** 单次语音合成请求 DTO */
export class SynthesizeDto {
  @ApiProperty({
    description: '待合成的文本内容（1-5000 字符）',
    example: '欢迎使用 WOPC 创业家平台',
    minLength: 1,
    maxLength: 5000,
  })
  @IsString()
  @IsNotEmpty({ message: 'text 不能为空' })
  @MinLength(1, { message: 'text 至少 1 字符' })
  @MaxLength(5000, { message: 'text 不能超过 5000 字符' })
  text: string;

  @ApiPropertyOptional({
    description: 'TTS 音色 ID（来自 voices 列表）',
    example: 'zh-CN-female-001',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  voiceId?: string;

  @ApiPropertyOptional({
    description: '语速倍率（0.5-2.0，1.0 为正常）',
    example: 1.0,
    minimum: 0.5,
    maximum: 2.0,
    default: 1.0,
  })
  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(2.0)
  @Type(() => Number)
  speed?: number;

  @ApiPropertyOptional({
    description: '音调调节（-12 ~ +12 半音）',
    example: 0,
    minimum: -12,
    maximum: 12,
    default: 0,
  })
  @IsOptional()
  @IsNumber()
  @Min(-12)
  @Max(12)
  @Type(() => Number)
  pitch?: number;

  @ApiPropertyOptional({
    description: '音量（0-100）',
    example: 80,
    minimum: 0,
    maximum: 100,
    default: 80,
  })
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  @Type(() => Number)
  volume?: number;

  @ApiPropertyOptional({
    description: '情感风格',
    enum: TTS_EMOTIONS,
    example: 'neutral',
  })
  @IsOptional()
  @IsIn([...TTS_EMOTIONS])
  emotion?: string;

  @ApiPropertyOptional({
    description: '音频输出格式',
    enum: TTS_FORMATS,
    example: 'mp3',
    default: 'mp3',
  })
  @IsOptional()
  @IsIn([...TTS_FORMATS])
  format?: string;
}

/** 批量合成中的单条文章 */
export interface BatchArticleItem {
  id: string;
  title: string;
  content: string;
  voiceId?: string;
}

/** 批量语音合成请求 DTO */
export class BatchSynthesizeDto {
  @ApiProperty({
    description: '待合成的文章列表（1-50 条）',
    type: 'array',
    minItems: 1,
    maxItems: 50,
    example: [
      {
        id: 'art-001',
        title: 'WOPC 2026 春季发布',
        content: '欢迎使用 WOPC 创业家平台 2026 春季版。',
        voiceId: 'zh-CN-female-001',
      },
    ],
  })
  @IsArray()
  @ArrayMinSize(1, { message: 'articles 至少 1 条' })
  @ArrayMaxSize(50, { message: 'articles 最多 50 条' })
  articles: BatchArticleItem[];

  @ApiPropertyOptional({
    description: '并发度（1-5）',
    example: 2,
    minimum: 1,
    maximum: 5,
    default: 2,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  concurrency?: number;
}
