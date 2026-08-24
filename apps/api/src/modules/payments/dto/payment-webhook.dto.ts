import { IsNotEmpty, IsOptional, IsString, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PaymentWebhookDto {
  /** HTTP 请求头（含签名信息） */
  @ApiPropertyOptional({ description: 'HTTP 请求头' })
  @IsOptional()
  @IsObject()
  headers?: Record<string, string>;

  /** 原始 Webhook body */
  @ApiProperty({ description: '原始 Webhook 数据' })
  @IsNotEmpty()
  body!: unknown;

  /** 幂等键 */
  @ApiPropertyOptional({ description: '幂等性键' })
  @IsOptional()
  @IsString()
  idempotencyKey?: string;

  /** 支付提供商 */
  @ApiPropertyOptional({ description: '支付提供商名称' })
  @IsOptional()
  @IsString()
  provider?: string;

  /** 业务订单号 */
  @ApiPropertyOptional({ description: '业务订单号' })
  @IsOptional()
  @IsString()
  orderNo?: string;

  /** 第三方交易ID */
  @ApiPropertyOptional({ description: '第三方交易ID' })
  @IsOptional()
  @IsString()
  transactionId?: string;
}
