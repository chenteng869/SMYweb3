/**
 * 查询支付列表 DTO
 * 定义分页和筛选查询参数
 */

import { IsOptional, IsInt, Min, Max, IsString, IsIn, IsDateString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class QueryPaymentDto {
  /** 页码（从1开始） */
  @ApiPropertyOptional({ description: '页码', default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: '页码必须为整数' })
  @Min(1, { message: '页码最小为 1' })
  page?: number = 1;

  /** 每页条数 */
  @ApiPropertyOptional({ description: '每页条数', default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'pageSize 必须为整数' })
  @Min(1, { message: 'pageSize 最小为 1' })
  @Max(100, { message: 'pageSize 最大为 100' })
  pageSize?: number = 20;

  /** 按用户 ID 筛选 */
  @ApiPropertyOptional({ description: '用户 ID' })
  @IsOptional()
  @Type(() => Number)
  userId?: number;

  /** 按状态筛选 */
  @ApiPropertyOptional({
    description: '支付状态',
    enum: ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REFUNDED', 'EXPIRED'],
  })
  @IsOptional()
  @IsString()
  status?: string;

  /** 按渠道筛选 */
  @ApiPropertyOptional({
    description: '支付渠道',
    enum: ['STRIPE', 'USDT_TRC20', 'PIX', 'GRABPAY', 'WIRE'],
  })
  @IsOptional()
  @IsString()
  channel?: string;

  /** 按货币筛选 */
  @ApiPropertyOptional({ description: '货币代码', example: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

  /** 关键词搜索（订单号/参考号/描述） */
  @ApiPropertyOptional({ description: '搜索关键词' })
  @IsOptional()
  @IsString()
  search?: string;

  /** 开始日期 */
  @ApiPropertyOptional({ description: '开始日期', example: '2026-01-01' })
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  /** 结束日期 */
  @ApiPropertyOptional({ description: '结束日期', example: '2026-06-30' })
  @IsOptional()
  @IsDateString()
  dateTo?: string;
}
