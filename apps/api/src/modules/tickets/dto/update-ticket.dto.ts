import { IsOptional, IsIn, IsInt, IsString, Min } from 'class-validator';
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

export class UpdateTicketDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsIn([...TICKET_STATUS_VALUES])
  status?: string;

  @IsOptional()
  @IsIn([...TICKET_CATEGORY_VALUES])
  category?: string;

  @IsOptional()
  @IsIn([...TICKET_PRIORITY_VALUES])
  priority?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  assigneeId?: number;
}
