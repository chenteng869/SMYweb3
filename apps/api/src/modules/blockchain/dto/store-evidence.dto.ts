import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsString, IsOptional, Min, Max, MaxLength, MinLength, IsIn } from 'class-validator';
import { Type } from 'class-transformer';

/** 证据类型枚举 */
const EVIDENCE_TYPE_VALUES = [
  'document',
  'image',
  'video',
  'audio',
  'contract',
  'transaction',
  'other',
] as const;

/**
 * 存证请求 DTO
 * 流程：上传文件 → 调用此接口 → 写入区块链存证 → 返回证据 hash
 */
export class StoreEvidenceDto {
  @ApiProperty({
    description: '关联的文件 ID（file-storage 服务返回的主键）',
    example: 1024,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  fileId: number;

  @ApiProperty({
    description: '关联的 DID 标识',
    example: 'did:eth:0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    minLength: 1,
    maxLength: 256,
  })
  @IsString()
  @MinLength(1)
  @MaxLength(256)
  didId: string;

  @ApiProperty({
    description: '存证用户 ID（必须为登录用户）',
    example: 1001,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  userId: number;

  @ApiProperty({
    description: '原始文件名',
    example: 'contract-2026-01-15.pdf',
    minLength: 1,
    maxLength: 255,
  })
  @IsString()
  @MaxLength(255)
  fileName: string;

  @ApiProperty({
    description: '证据类型',
    enum: EVIDENCE_TYPE_VALUES,
    example: 'document',
  })
  @IsIn([...EVIDENCE_TYPE_VALUES])
  evidenceType: string;

  @ApiPropertyOptional({
    description: '证据描述',
    example: '2026 年 1 月签署的 SaaS 合作合同',
    maxLength: 1000,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}
