import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsInt,
  Min,
  IsIn,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 区块链模块的签署文档请求 DTO
 * （与 signature 模块的 SignDocumentDto 字段不同，独立命名以避免 Swagger 重复 schema）
 */
export class BlockchainSignDocumentDto {
  @ApiProperty({
    description: '目标文档 ID',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'documentId 不能为空' })
  documentId: number;

  @ApiProperty({
    description: '签署方 DID ID',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'signerDid 不能为空' })
  signerDid: number;

  @ApiPropertyOptional({
    description: '签名算法',
    enum: ['ECDSA', 'EdDSA', 'RSA', 'SM2'],
    default: 'ECDSA',
    example: 'ECDSA',
  })
  @IsOptional()
  @IsString()
  @IsIn(['ECDSA', 'EdDSA', 'RSA', 'SM2'], { message: '不支持的签名算法' })
  algorithm?: string;

  @ApiPropertyOptional({
    description: '签署客户端 IP',
    example: '192.168.1.1',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  @Matches(/^[0-9a-fA-F:.]+$/, { message: 'ipAddress 格式不正确' })
  ipAddress?: string;

  @ApiPropertyOptional({
    description: '签署客户端 UA',
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) ...',
    maxLength: 512,
  })
  @IsOptional()
  @IsString()
  @MaxLength(512)
  userAgent?: string;
}

/**
 * 区块链模块的签名验证请求 DTO
 * （与 signature 模块同名但独立 schema，避免合并）
 */
export class BlockchainVerifySignatureDto {
  @ApiProperty({
    description: '签名记录 ID（来自链上签发后返回的 id）',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'signatureId 不能为空' })
  signatureId: number;
}
