import { ApiProperty } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

/**
 * 告警处理 DTO
 *
 * 用于 POST /command/alerts/:id/resolve 端点。
 * 由于本期复用 Notification 表，无 resolved_at/resolved_by 字段，
 * 处理动作通过 audit_log 留痕（操作人 + 说明）。
 */
export class ResolveAlertDto {
  @ApiProperty({
    description: '处理说明（将写入审计日志）',
    example: '已联系商户确认系网络抖动，链路恢复',
    required: false,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  note?: string;
}
