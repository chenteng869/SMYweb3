import { IsString, IsOptional, IsObject, MaxLength, Min } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * Sumsub Webhook 接收 DTO (原始 body + signature)
 */
export class KycWebhookDto {
  /** 原始请求体 JSON 字符串 - 由中间件/拦截器注入 */
  @ApiProperty({
    description: 'Webhook 原始载荷(JSON 字符串)',
    example: '{"applicantId":"5fa...","eventId":"abc","type":"applicantReviewed"}',
    minLength: 4,
    maxLength: 64_000,
  })
  @IsString()
  @Min(4)
  @MaxLength(64_000)
  rawBody: string;

  /** X-Payload-Digest 签名头值 */
  @ApiProperty({
    description: 'HMAC-SHA256 签名（十六进制字符串，64 字符）',
    example: 'a' + 'b'.repeat(63),
    pattern: '^[a-fA-F0-9]{64}$',
    minLength: 64,
    maxLength: 64,
  })
  @IsString()
  @MaxLength(64)
  signature: string;
}
