import { Type } from 'class-transformer';
import { IsString, IsOptional, IsEnum, MaxLength, Min, IsInt } from 'class-validator';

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
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  userId?: number;

  @IsString()
  @MaxLength(200)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsEnum(TicketCategory)
  category?: string = TicketCategory.GENERAL;

  @IsOptional()
  @IsEnum(TicketPriority)
  priority?: string = TicketPriority.P3;
}
