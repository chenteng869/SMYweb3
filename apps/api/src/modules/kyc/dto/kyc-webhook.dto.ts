import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Sumsub Webhook 接收 DTO (原始 body + signature)
 */
export class KycWebhookDto {
  /** 原始请求体 JSON 字符串 - 由中间件/拦截器注入 */
  @ApiProperty({ description: 'Webhook 原始载荷(JSON字符串)' })
  rawBody: string;

  /** X-Payload-Digest 签名头值 */
  @ApiProperty({ description: 'HMAC-SHA256 签名' })
  signature: string;
}
