import { IsOptional, IsIn, IsInt, IsString, Min, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** 工单状态值（内联定义，避免 Swagger 插件绝对路径问题） */
const TICKET_STATUS_VALUES = [
  'open',
  'in_progress',
  'waiting_customer',
  'resolved',
  'closed',
] as const;

/** 工单分类值（内联定义） */
const TICKET_CATEGORY_VALUES = [
  'general',
  'technical',
  'billing',
  'account',
  'compliance',
] as const;

/** 工单优先级值（内联定义） */
const TICKET_PRIORITY_VALUES = ['P1', 'P2', 'P3', 'P4'] as const;

export class UpdateTicketDto {
  @ApiPropertyOptional({
    description: '新标题',
    example: '问题已复现，等待修复',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    description: '新描述',
    example: '补充：问题仅在 iOS Safari 出现。',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: '工单状态',
    enum: TICKET_STATUS_VALUES,
    example: 'in_progress',
  })
  @IsOptional()
  @IsIn([...TICKET_STATUS_VALUES])
  status?: string;

  @ApiPropertyOptional({
    description: '工单分类',
    enum: TICKET_CATEGORY_VALUES,
    example: 'technical',
  })
  @IsOptional()
  @IsIn([...TICKET_CATEGORY_VALUES])
  category?: string;

  @ApiPropertyOptional({
    description: '优先级',
    enum: TICKET_PRIORITY_VALUES,
    example: 'P2',
  })
  @IsOptional()
  @IsIn([...TICKET_PRIORITY_VALUES])
  priority?: string;

  @ApiPropertyOptional({
    description: '处理人 ID',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assigneeId?: number;
}
