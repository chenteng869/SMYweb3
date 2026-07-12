import { IsNotEmpty, IsString, IsOptional, IsInt, Min } from 'class-validator';

/**
 * 文件存证请求 DTO
 */
export class StoreEvidenceDto {
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'fileId 不能为空' })
  fileId: number;

  @IsOptional()
  @IsInt()
  didId?: number;

  @IsOptional()
  @IsInt()
  userId?: number;

  @IsOptional()
  @IsString()
  fileName?: string;

  @IsOptional()
  @IsString()
  evidenceType?: string; // document/signature/report

  @IsOptional()
  @IsString()
  description?: string; // 存证描述/备注
}
