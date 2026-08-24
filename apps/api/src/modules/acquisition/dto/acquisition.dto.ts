import { IsString, IsOptional, IsArray, IsEnum, IsObject, Min, Max, IsInt } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 单平台数据采集请求 DTO
 */
export class CollectDto {
  @ApiProperty({
    description: '目标平台',
    enum: ['twitter', 'youtube', 'telegram', 'douyin', 'xiaohongshu'],
    example: 'twitter',
  })
  @IsString()
  platform: string;

  @ApiProperty({
    description: '搜索关键词或查询条件',
    example: 'AI startup',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @Min(1)
  @Max(500)
  query: string;

  @ApiPropertyOptional({
    description: '采集数量上限（1-500）',
    example: 50,
    minimum: 1,
    maximum: 500,
    default: 50,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(500)
  limit?: number;

  @ApiPropertyOptional({
    description: '平台特定选项（如地区、语言等）',
    example: { lang: 'en', region: 'US' },
  })
  @IsOptional()
  @IsObject()
  options?: Record<string, any>;
}

/**
 * 批量采集请求 DTO
 */
export class BatchCollectDto {
  @ApiProperty({
    description: '采集任务列表',
    type: 'array',
    minItems: 1,
    maxItems: 100,
    example: [
      { platform: 'twitter', query: 'AI startup', limit: 50 },
      { platform: 'youtube', query: 'WOPC tutorial', limit: 30 },
    ],
  })
  @IsArray()
  tasks: any[];
}

/**
 * 数据导出请求 DTO
 */
export class ExportDto {
  @ApiPropertyOptional({
    description: '过滤条件',
  })
  @IsOptional()
  @IsObject()
  filters?: {
    platform?: string;
    minScore?: number;
    maxScore?: number;
    dateFrom?: string;
    dateTo?: string;
    tags?: string[];
    hasContact?: boolean;
  };

  @ApiProperty({
    description: '导出格式',
    enum: ['csv', 'json'],
    example: 'csv',
  })
  @IsEnum(['csv', 'json'])
  format: 'csv' | 'json';

  @ApiPropertyOptional({
    description: '日期范围筛选',
  })
  @IsOptional()
  @IsObject()
  dateRange?: {
    start: string;
    end: string;
  };
}

/**
 * 定时采集配置 DTO
 */
export class ScheduleCollectionDto {
  @ApiProperty({
    description: 'Cron 表达式（标准 5 段）',
    example: '0 9 * * *',
    minLength: 9,
    maxLength: 64,
  })
  @IsString()
  @Min(9)
  @Max(64)
  cronExpression: string;

  @ApiProperty({
    description: '采集任务配置',
    example: {
      name: 'AI 创业线索日报',
      tasks: [
        { platform: 'twitter', query: 'AI startup' },
        { platform: 'youtube', query: 'WOPC tutorial' },
      ],
      enableDeduplication: true,
      enableScoring: true,
      autoSave: true,
    },
  })
  @IsObject()
  config: CollectionConfig;

  @ApiPropertyOptional({
    description: '时区（IANA 名称）',
    example: 'Asia/Shanghai',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @Max(64)
  timezone?: string;
}

/**
 * 采集任务配置
 */
export interface CollectionConfig {
  /** 任务名称 */
  name: string;
  /** 采集任务列表 */
  tasks: Array<{
    platform: string;
    query: string;
    options?: Record<string, any>;
  }>;
  /** 关联的营销活动 ID */
  campaignId?: string;
  /** 是否启用去重 */
  enableDeduplication?: boolean;
  /** 是否启用评分 */
  enableScoring?: boolean;
  /** 是否自动保存到数据库 */
  autoSave?: boolean;
}

/**
 * 分页查询参数
 */
export class PaginationDto {
  @ApiPropertyOptional({
    description: '页码（从 1 开始）',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({
    description: '每页大小（1-100）',
    example: 20,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}
