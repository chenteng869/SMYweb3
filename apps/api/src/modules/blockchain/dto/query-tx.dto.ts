import { IsOptional, IsInt, Min, Max, IsString } from 'class-validator';

/**
 * 交易查询请求 DTO
 */
export class QueryTxDto {
  @IsOptional()
  @IsString()
  txHash?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  evidenceId?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(100) // 最大查询最近100条
  limit?: number;

  @IsOptional()
  @IsString()
  address?: string; // 按地址筛选

  @IsOptional()
  @IsString()
  type?: string; // did/sbt/evidence/signature
}
