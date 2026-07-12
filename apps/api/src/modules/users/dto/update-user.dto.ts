import {
  IsOptional,
  IsString,
  IsEmail,
  IsEnum,
  IsInt,
  MinLength,
  MaxLength,
  IsBoolean,
  IsNotEmpty,
} from 'class-validator';
import { Type } from 'class-transformer';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsString()
  avatar?: string;

  @IsOptional()
  @IsEnum(['pending', 'verified', 'rejected'])
  kycStatus?: string;

  @IsOptional()
  @IsString()
  kycName?: string;

  @IsOptional()
  @IsString()
  kycIdNo?: string;

  @IsOptional()
  @IsString()
  kycCountry?: string;

  @IsOptional()
  @IsInt()
  @Type(() => Number)
  dlcLevel?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsBoolean()
  isBanned?: boolean;

  @IsOptional()
  @IsString()
  bannedReason?: string;
}
