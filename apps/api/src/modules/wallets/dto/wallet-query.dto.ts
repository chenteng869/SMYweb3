import { IsOptional, IsInt, IsString, Min, Max, IsEnum } from 'class-validator';
import { Type } from 'class-transformer';

export class WalletQueryDto {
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
  walletAddress?: string;

  @IsOptional()
  @IsEnum(['metamask', 'walletconnect', 'coinbase', 'other'])
  walletType?: string;

  @IsOptional()
  @IsEnum(['primary', 'secondary'])
  role?: string;
}
