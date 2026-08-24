import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 从 registration-status.enum 导出的值列表，避免 Swagger 插件绝对路径问题 */
const REGISTRATION_STATUS_VALUES = [
  'DRAFT',
  'SUBMITTED',
  'PENDING_REVIEW',
  'INFO_REQUESTED',
  'APPROVED',
  'REJECTED',
  'ACTIVE',
  'CLOSED',
];

export class TransitionDto {
  @ApiProperty({
    description: '目标状态',
    enum: REGISTRATION_STATUS_VALUES,
    example: 'PENDING_REVIEW',
  })
  @IsIn(REGISTRATION_STATUS_VALUES, { message: '无效的状态值' })
  toStatus: string;

  @ApiPropertyOptional({
    description: '状态变更原因（仅 INFO_REQUESTED/REJECTED 时建议填写）',
    example: '材料不完整，请补充项目计划书',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
