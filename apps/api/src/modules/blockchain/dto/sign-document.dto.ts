import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  MaxLength,
  MinLength,
  IsIn,
} from 'class-validator';
import { Type } from 'class-transformer';

/** 支持的签名算法（内联定义） */
const SIGNATURE_ALGORITHM_VALUES = ['ECDSA', 'EdDSA', 'RSA', 'SM2'] as const;

/**
 * 电子签名请求 DTO
 */
export class SignDocumentDto {
  @ApiProperty({
    description: '待签名文档 ID',
    example: 1024,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  @IsNotEmpty({ message: 'documentId 不能为空' })
  documentId: number;

  @ApiProperty({
    description: '签署人 DID 主键 ID',
    example: 7,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  @IsNotEmpty({ message: 'signerDid 不能为空' })
  signerDid: number;

  @ApiPropertyOptional({
    description: '签名算法（默认 ECDSA）',
    enum: SIGNATURE_ALGORITHM_VALUES,
    default: 'ECDSA',
    example: 'ECDSA',
  })
  @IsOptional()
  @IsString()
  @IsIn([...SIGNATURE_ALGORITHM_VALUES], { message: '不支持的签名算法' })
  algorithm?: string; // 默认 ECDSA

  @ApiPropertyOptional({
    description: '签署人客户端 IP（用于审计）',
    example: '203.0.113.42',
    minLength: 7,
    maxLength: 45,
    pattern: '^(?:\\d{1,3}\\.){3}\\d{1,3}$|^[0-9a-fA-F:]+$',
  })
  @IsOptional()
  @IsString()
  @MinLength(7)
  @MaxLength(45)
  ipAddress?: string;

  @ApiPropertyOptional({
    description: '签署人 User-Agent',
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    minLength: 1,
    maxLength: 1024,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(1024)
  userAgent?: string;
}

/**
 * 签名验证请求 DTO */
export class VerifySignatureDto {
  @ApiProperty({
    description: '已存在的签名记录 ID（用于反查/验证）',
    example: 88,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  @IsNotEmpty({ message: 'signatureId 不能为空' })
  signatureId: number;
}
