import { IsOptional, IsIn, IsInt, IsString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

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

export class QueryTicketDto {
  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  page?: number = 1;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsIn([...TICKET_STATUS_VALUES])
  status?: string;

  @IsOptional()
  @IsIn([...TICKET_CATEGORY_VALUES])
  category?: string;

  @IsOptional()
  @IsIn([...TICKET_PRIORITY_VALUES])
  priority?: string;

  @Type(() => Number)
  @IsOptional()
  @IsInt()
  assigneeId?: number;

  @IsOptional()
  @IsString()
  search?: string;
}
