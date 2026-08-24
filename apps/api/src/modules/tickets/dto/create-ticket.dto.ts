import { IsString, IsOptional, IsInt, Min, MaxLength, IsEnum, IsArray, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export enum TicketCategory {
  GENERAL = 'general',
  TECHNICAL = 'technical',
  BILLING = 'billing',
  ACCOUNT = 'account',
  COMPLIANCE = 'compliance',
}

export enum TicketPriority {
  P1 = 'P1', // 紧急
  P2 = 'P2', // 高
  P3 = 'P3', // 中（默认）
  P4 = 'P4', // 低
}

export class CreateTicketDto {
  @ApiPropertyOptional({
    description: '用户 ID（管理员代提单时使用）',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;

  @ApiProperty({
    description: '工单标题',
    example: '无法登录管理后台',
    minLength: 1,
    maxLength: 200,
  })
  @IsString()
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({
    description: '工单描述（详细问题说明）',
    example: '使用账号 13800138000 登录时一直返回 401，请协助排查。',
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @ApiPropertyOptional({
    description: '工单分类',
    enum: TicketCategory,
    default: TicketCategory.GENERAL,
    example: TicketCategory.TECHNICAL,
  })
  @IsOptional()
  @IsEnum(TicketCategory)
  category?: string = TicketCategory.GENERAL;

  @ApiPropertyOptional({
    description: '优先级',
    enum: TicketPriority,
    default: TicketPriority.P3,
    example: TicketPriority.P2,
  })
  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: string = TicketPriority.P3;
}
