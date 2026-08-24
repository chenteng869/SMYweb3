/**
 * Webhook DTO
 * 定义通用 Webhook 回调请求体 + 签名验证
 */

import {
  IsNotEmpty,
  IsOptional,
  IsString,
  IsObject,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WebhookDto {
  /** 原始回调数据 payload */
  @ApiProperty({
    description: 'Webhook 原始数据（JSON 字符串或对象）',
    example: { event: 'payment.succeeded', paymentId: 'pi_123' },
    minLength: 1,
    maxLength: 65536,
  })
  @IsNotEmpty({ message: 'payload 不能为空' })
  payload!: string | Record<string, unknown>;

  /** 签名字符串 */
  @ApiPropertyOptional({
    description: 'Webhook 签名（用于验证来源合法性）',
    example: 't=1623456789,v1=5257a869e7ecebeda32affa62cdfb3f4c2c1b1f7b3a7e1c8e2d9c3b1a4f6e8d7',
    minLength: 16,
    maxLength: 512,
    pattern: '^[A-Za-z0-9_,=.\\-]+$',
  })
  @IsOptional()
  @IsString()
  @MinLength(16)
  @MaxLength(512)
  @Matches(/^[A-Za-z0-9_,=.\-]+$/)
  signature?: string;

  /** 渠道标识（可选，用于多路复用端点时区分） */
  @ApiPropertyOptional({
    description: '渠道标识',
    enum: ['STRIPE', 'USDT_TRC20', 'PIX', 'GRABPAY', 'WIRE'],
  })
  @IsOptional()
  @IsString()
  channel?: string;

  /** 事件 ID（幂等处理用） */
  @ApiPropertyOptional({
    description: '事件唯一 ID（用于幂等性检查）',
    example: 'evt_1NqK8j2eZvKYlo2C8Z5Z5Z5Z',
    minLength: 4,
    maxLength: 128,
    pattern: '^[A-Za-z0-9_-]{4,128}$',
  })
  @IsOptional()
  @IsString()
  @MinLength(4)
  @MaxLength(128)
  @Matches(/^[A-Za-z0-9_-]{4,128}$/)
  eventId?: string;
}
