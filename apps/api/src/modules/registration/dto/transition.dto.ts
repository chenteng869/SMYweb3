import { IsIn, IsOptional, IsString } from 'class-validator';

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
  @IsIn(REGISTRATION_STATUS_VALUES, { message: '无效的状态值' })
  toStatus: string;

  @IsOptional()
  @IsString()
  reason?: string;
}
