import { IsString, IsNotEmpty, IsIn, IsOptional, IsNumber, Min, Max, MaxLength } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 审核操作类型 */
export const KYC_REVIEW_ACTIONS = ['approve', 'reject'] as const;
export type KycReviewAction = (typeof KYC_REVIEW_ACTIONS)[number];

/**
 * 管理员人工审核 DTO
 */
export class KycReviewDto {
  @ApiProperty({
    description: '审核操作: approve 通过 / reject 拒绝',
    enum: KYC_REVIEW_ACTIONS,
    example: 'approve',
  })
  @IsIn([...KYC_REVIEW_ACTIONS])
  @IsNotEmpty()
  action: string;

  @ApiPropertyOptional({
    description: '审核意见/拒绝原因（≤500 字符）',
    example: '材料齐全，通过审核',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({
    description: '审核人 ID (自动从 JWT 提取)',
    example: 1,
    minimum: 1,
    maximum: 1_000_000_000,
  })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  @Min(1)
  @Max(1_000_000_000)
  reviewerId?: number;
}
