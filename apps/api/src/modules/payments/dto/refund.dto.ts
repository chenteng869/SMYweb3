/**
 * 退款 DTO
 * 定义退款请求参数
 */

import { IsNumber, IsOptional, IsString, Min, Max, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RefundDto {
  /**
   * 原支付交易 ID（可选——路由 POST /:id/refund 的 :id 就是 paymentId，
   * 这里只在需要用 body 覆盖 URL 参数时才传）
   */
  @ApiPropertyOptional({
    description: '原支付交易 ID（不传则用 URL 中的 :id）',
    example: 'pi_1234567890',
    minLength: 1,
    maxLength: 128,
  })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  paymentId?: string;

  /** 退款原因 */
  @ApiPropertyOptional({
    description: '退款原因',
    example: '客户申请退款',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  /** 退款金额（不传则全额退款） */
  @ApiPropertyOptional({
    description: '退款金额（不填则全额退款）',
    example: 99.99,
    minimum: 0.01,
    maximum: 1_000_000_000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: '退款金额必须为数字' })
  @Min(0.01, { message: '退款金额必须大于 0.01' })
  @Max(1_000_000_000, { message: '退款金额超出上限' })
  amount?: number;
}
