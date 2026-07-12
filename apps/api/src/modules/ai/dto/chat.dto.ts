import { IsString, IsOptional, IsNumber, Min, Max, IsIn } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** 新闻改写风格 */
export const REWRITE_STYLES = ['formal', 'casual', 'professional', 'engaging'] as const;
export type RewriteStyle = (typeof REWRITE_STYLES)[number];

/** AI 对话请求 DTO */
export class ChatDto {
  @IsOptional()
  @IsString()
  agentId?: string;

  @IsString()
  message: string;

  @IsOptional()
  @IsString()
  sessionId?: string;

  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  userId?: number;
}

/** SSE 流式对话请求 DTO */
export class StreamChatDto extends ChatDto {}

/** 文本摘要请求 DTO */
export class SummarizeDto {
  @IsString()
  text: string;

  @IsOptional()
  @IsNumber()
  @Min(50)
  @Max(2000)
  @Type(() => Number)
  maxLength?: number;
}

/** 翻译请求 DTO */
export class TranslateDto {
  @IsString()
  text: string;

  @IsString()
  targetLang: string; // en/zh/ja/ko/fr/de 等
}

/** 改写文章请求 DTO */
export class RewriteArticleDto {
  @IsString()
  articleId: string;

  @ApiPropertyOptional({ description: '改写风格', enum: REWRITE_STYLES })
  @IsOptional()
  @IsIn([...REWRITE_STYLES])
  style?: string;
}
