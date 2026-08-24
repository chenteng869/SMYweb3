import { IsString, IsOptional } from 'class-validator';

/** 批量合成中的单条文章 */
export class BatchArticleDto {
  @IsString()
  id: string;

  @IsString()
  title: string;

  @IsString()
  content: string;

  @IsOptional()
  @IsString()
  voiceId?: string;
}
