/**
 * Webhook DTO
 * 定义通用 Webhook 回调请求体 + 签名验证
 */

import { IsNotEmpty, IsOptional, IsString, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class WebhookDto {
  /** 原始回调数据 payload */
  @ApiProperty({ description: 'Webhook 原始数据（JSON 字符串或对象）' })
  @IsNotEmpty({ message: 'payload 不能为空' })
  payload!: string | Record<string, unknown>;

  /** 签名字符串 */
  @ApiPropertyOptional({ description: 'Webhook 签名（用于验证来源合法性）' })
  @IsOptional()
  @IsString()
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
  @ApiPropertyOptional({ description: '事件唯一 ID（用于幂等性检查）', example: 'evt_xxx' })
  @IsOptional()
  @IsString()
  eventId?: string;
}
