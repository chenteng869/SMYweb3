import { IsString, IsOptional, IsNumber, Min, Max, IsArray, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** TTS 音频输出格式 */
export const TTS_FORMATS = ['mp3', 'wav', 'ogg'] as const;
export type TtsFormat = (typeof TTS_FORMATS)[number];

/** TTS 情感风格 */
export const TTS_EMOTIONS = ['neutral', 'happy', 'sad', 'angry', 'serious'] as const;
export type TtsEmotion = (typeof TTS_EMOTIONS)[number];

/** 单次语音合成请求 DTO */
export class SynthesizeDto {
  @IsString()
  text: string;

  @IsOptional()
  @IsString()
  voiceId?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(2.0)
  @Type(() => Number)
  speed?: number;

  @IsOptional()
  @IsNumber()
  @Min(-12)
  @Max(12)
  @Type(() => Number)
  pitch?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(100)
  @Type(() => Number)
  volume?: number;

  @ApiPropertyOptional({ description: '情感风格', enum: TTS_EMOTIONS })
  @IsOptional()
  @IsIn([...TTS_EMOTIONS])
  emotion?: string;

  @ApiPropertyOptional({ description: '音频输出格式', enum: TTS_FORMATS })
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
  @ApiPropertyOptional({ type: 'array', description: '文章列表' })
  @IsArray()
  articles: BatchArticleItem[];

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(5)
  @Type(() => Number)
  concurrency?: number;
}
