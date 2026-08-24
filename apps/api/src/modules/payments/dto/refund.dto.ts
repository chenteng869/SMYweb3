/**
 * 退款 DTO
 * 定义退款请求参数
 */

import {
  IsNumber,
  IsOptional,
  IsString,
  Min,
  Max,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

export class RefundDto {
  /**
   * 原支付交易 ID（可选——路由 POST /:id/refund 的 :id 就是 paymentId，
   * 这里只在需要用 body 覆盖 URL 参数时才传）
   */
  @ApiPropertyOptional({
    description: '原支付交易 ID（不传则用 URL 中的 :id）',
    example: 'pi_1234567890abcdef',
    minLength: 4,
    maxLength: 128,
    pattern: '^[A-Za-z0-9_-]{4,128}$',
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9_-]{4,128}$/, { message: 'paymentId 格式无效' })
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
  @MinLength(1)
  @MaxLength(500)
  reason?: string;

  /** 退款金额（不传则全额退款） */
  @ApiPropertyOptional({
    description: '退款金额（不填则全额退款）',
    example: 99.99,
    minimum: 0.01,
    maximum: 10000000,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber({}, { message: '退款金额必须为数字' })
  @Min(0.01, { message: '退款金额必须 >= 0.01' })
  @Max(10000000, { message: '退款金额上限 1000 万' })
  amount?: number;
}
