import {
  IsString,
  IsNotEmpty,
  IsNumber,
  Min,
  IsEnum,
  ValidateIf,
  IsOptional,
} from 'class-validator';
import { Type } from 'class-transformer';

export class TransferDto {
  @IsString()
  @IsNotEmpty()
  fromAddress: string;

  @IsString()
  @IsNotEmpty()
  toAddress: string;

  @IsNumber()
  @Min(0.0001)
  @Type(() => Number)
  amount: number;

  @IsOptional()
  @IsString()
  @IsEnum(['DVC', 'USDT', 'ETH', 'native'])
  token?: string = 'USDT';

  @IsOptional()
  @IsString()
  memo?: string;

  @IsOptional()
  @IsString()
  chainId?: string = '137';
}
