import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

/**
 * 文件存证请求 DTO
 */
export class StoreEvidenceDto {
  @ApiProperty({
    description: '文件 ID（已上传到 Files 模块的 fileId）',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'fileId 不能为空' })
  fileId: number;

  @ApiPropertyOptional({
    description: '关联的 DID 编号',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  didId?: number;

  @ApiPropertyOptional({
    description: '发起存证的用户 ID（管理员代为存证时使用）',
    example: 1,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  userId?: number;

  @ApiPropertyOptional({
    description: '文件原始名称',
    example: 'contract-v1.pdf',
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  fileName?: string;

  @ApiPropertyOptional({
    description: '存证类型（document / signature / report / other）',
    example: 'document',
    enum: ['document', 'signature', 'report', 'other'],
  })
  @IsOptional()
  @IsString()
  evidenceType?: string;

  @ApiPropertyOptional({
    description: '存证描述/备注',
    example: 'WOPC 创始团队劳动合同 (2026 版)',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;
}
