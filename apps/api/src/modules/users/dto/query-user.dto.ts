import { IsOptional, IsInt, IsString, Min, Max, IsBoolean, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export class QueryUserDto {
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
  @IsEnum(['pending', 'verified', 'rejected'])
  kycStatus?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  dlcLevel?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
