import {
  IsString,
  IsNotEmpty,
  IsIn,
  IsOptional,
  IsNumber,
  Min,
  Max,
  MinLength,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/** 审核操作类型 */
export const KYC_REVIEW_ACTIONS = ['approve', 'reject'] as const;
export type KycReviewAction = (typeof KYC_REVIEW_ACTIONS)[number];

/**
 * 管理员人工审核 DTO
 */
export class KycReviewDto {
  @ApiProperty({
    description: '审核操作',
    enum: KYC_REVIEW_ACTIONS,
    example: 'approve',
  })
  @IsIn([...KYC_REVIEW_ACTIONS])
  @IsNotEmpty()
  action: string;

  @ApiPropertyOptional({
    description: '审核意见/拒绝原因',
    example: '证件清晰，信息一致',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason?: string;

  @ApiPropertyOptional({
    description: '审核人 ID (自动从 JWT 提取)',
    example: 1,
    minimum: 1,
    maximum: 999999999,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(999999999)
  reviewerId?: number;
}
