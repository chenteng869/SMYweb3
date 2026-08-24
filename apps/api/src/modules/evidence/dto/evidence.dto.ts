import { IsInt, IsOptional, IsString, IsIn, Min, Max, MaxLength, Matches } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 证据类型允许值 */
export const EVIDENCE_TYPE_VALUES = ['document', 'signature', 'report'] as const;
export type EvidenceType = (typeof EVIDENCE_TYPE_VALUES)[number];

/**
 * 创建区块链存证请求 DTO
 */
export class CreateEvidenceDto {
  /** 文件存储记录 ID（必填，关联 FileStorage 表） */
  @ApiProperty({
    description: '文件存储记录 ID（必填，关联 FileStorage 表）',
    example: 1,
    minimum: 1,
    maximum: 1_000_000_000,
  })
  @IsInt()
  @Min(1)
  @Max(1_000_000_000)
  fileId: number;

  /** DID 标识 ID（可选） */
  @ApiPropertyOptional({
    description: 'DID 标识 ID（可选）',
    example: 1,
    minimum: 1,
    maximum: 1_000_000_000,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1_000_000_000)
  didId?: number;

  /** 证据类型：文档 / 签名 / 报告 */
  @ApiPropertyOptional({
    enum: EVIDENCE_TYPE_VALUES,
    description: '证据类型：文档 / 签名 / 报告',
    example: 'document',
  })
  @IsOptional()
  @IsString()
  @IsIn([...EVIDENCE_TYPE_VALUES])
  evidenceType?: string;

  /** 额外元数据（JSON 字符串） */
  @ApiPropertyOptional({
    description: '额外元数据（JSON 字符串）',
    example: '{"hash":"0xabc...","size":1024}',
    minLength: 2,
    maxLength: 5000,
  })
  @IsOptional()
  @IsString()
  @Min(2)
  @MaxLength(5000)
  metadata?: string;
}

/**
 * 验证区块链存证请求 DTO
 */
export class VerifyEvidenceDto {
  @ApiProperty({
    description: '存证记录 ID',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  evidenceId: number;
}

/**
 * 查询区块链存证列表请求 DTO
 */
export class QueryEvidenceDto {
  @ApiPropertyOptional({
    description: '按文件 ID 筛选',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  @Min(1)
  fileId?: number;

  @ApiPropertyOptional({
    description: '按交易哈希筛选（0x + 64 位十六进制）',
    example: '0x' + 'a'.repeat(64),
    pattern: '^0x[a-fA-F0-9]{64}$',
    minLength: 66,
    maxLength: 66,
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{64}$/)
  txHash?: string;

  @ApiPropertyOptional({
    description: '按 DID ID 筛选',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Type(() => Number)
  @Min(1)
  didId?: number;

  @ApiPropertyOptional({
    description: '分页页码（从 1 开始）',
    example: 1,
    minimum: 1,
    default: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  page?: number;

  @ApiPropertyOptional({
    description: '每页条数（1-100）',
    example: 20,
    minimum: 1,
    maximum: 100,
    default: 20,
  })
  @IsOptional()
  @Type(() => Number)
  @Min(1)
  @Max(100)
  limit?: number;
}
