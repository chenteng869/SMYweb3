import { IsString, IsNotEmpty, IsIn, IsOptional, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 审核操作类型 */
export const KYC_REVIEW_ACTIONS = ['approve', 'reject'] as const;
export type KycReviewAction = (typeof KYC_REVIEW_ACTIONS)[number];

/**
 * 管理员人工审核 DTO
 */
export class KycReviewDto {
  @ApiProperty({ description: '审核操作: approve/reject', enum: KYC_REVIEW_ACTIONS })
  @IsIn([...KYC_REVIEW_ACTIONS])
  @IsNotEmpty()
  action: string;

  @ApiPropertyOptional({ description: '审核意见/拒绝原因' })
  @IsOptional()
  @IsString()
  reason?: string;

  @ApiPropertyOptional({ description: '审核人 ID (自动从 JWT 提取)' })
  @IsOptional()
  @IsNumber()
  reviewerId?: number;
}
