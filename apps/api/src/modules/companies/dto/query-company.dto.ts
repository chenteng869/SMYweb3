import { IsOptional, IsInt, IsString, Min, Max, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryCompanyDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;

  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsEnum(['sole_proprietorship', 'partnership', 'llc', 'corporation', 'other'])
  type?: string;

  @IsOptional()
  @IsEnum(['active', 'inactive', 'pending', 'suspended'])
  status?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  userId?: number;
}
