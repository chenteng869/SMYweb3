import { IsInt, IsOptional, IsString, IsIn, Min, Max, MaxLength, MinLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * 签署文档请求 DTO
 */
export class SignDocumentDto {
  @ApiProperty({
    description: '目标文档 ID',
    example: 1,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  documentId: number;

  @ApiPropertyOptional({
    description: '签名算法',
    enum: ['ECDSA', 'EdDSA', 'RSA', 'SM2'],
    default: 'ECDSA',
    example: 'ECDSA',
  })
  @IsOptional()
  @IsString()
  @IsIn(['ECDSA', 'EdDSA', 'RSA', 'SM2'])
  algorithm?: 'ECDSA' | 'EdDSA' | 'RSA' | 'SM2' = 'ECDSA';
}

/**
 * 撤销签名请求 DTO
 */
export class RevokeSignatureDto {
  @ApiProperty({
    description: '撤销原因说明',
    example: '文档内容已更新需重新签署',
    minLength: 1,
    maxLength: 500,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason: string;
}

/**
 * 验证签名请求 DTO
 */
export class VerifySignatureDto {
  @ApiProperty({
    description: '签名记录 ID',
    example: 1,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  signatureId: number;
}
