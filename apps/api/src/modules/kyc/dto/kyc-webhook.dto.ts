import {
  IsString,
  IsOptional,
  IsObject,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * Sumsub Webhook 接收 DTO (原始 body + signature)
 */
export class KycWebhookDto {
  /** 原始请求体 JSON 字符串 - 由中间件/拦截器注入 */
  @ApiProperty({
    description: 'Webhook 原始载荷 (JSON 字符串)',
    example: '{"eventId":"abc123","type":"applicantReviewed"}',
    minLength: 2,
    maxLength: 1048576,
  })
  @IsString()
  @IsNotEmpty({ message: 'rawBody 不能为空' })
  @MinLength(2)
  @MaxLength(1048576, { message: 'rawBody 不能超过 1MB' })
  rawBody: string;

  /** X-Payload-Digest 签名头值 */
  @ApiProperty({
    description: 'HMAC-SHA256 签名 (hex)',
    example: 'a1b2c3d4e5f6789012345678901234567890123456789012345678901234abcd',
    minLength: 64,
    maxLength: 64,
    pattern: '^[a-fA-F0-9]{64}$',
  })
  @IsString()
  @IsNotEmpty({ message: 'signature 不能为空' })
  @MinLength(64)
  @MaxLength(64)
  @Matches(/^[a-fA-F0-9]{64}$/, { message: 'signature 必须是 64 位 hex 字符串' })
  signature: string;
}
