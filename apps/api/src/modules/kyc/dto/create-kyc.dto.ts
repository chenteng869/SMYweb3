import {
  IsString,
  IsOptional,
  IsEnum,
  IsNumber,
  Min,
  Max,
  MinLength,
  MaxLength,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * 开始 KYC 认证请求 DTO
 */
export class CreateKycDto {
  @ApiProperty({
    description: '审核级别名称（basic-kyc-level / advanced-kyc-level）',
    default: 'basic-kyc-level',
    example: 'basic-kyc-level',
    minLength: 1,
    maxLength: 64,
    pattern: '^[a-z][a-z0-9-]{0,63}$',
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  @Matches(/^[a-z][a-z0-9-]{0,63}$/, { message: 'levelName 必须是小写字母+数字+短横线' })
  levelName?: string = 'basic-kyc-level';

  @ApiPropertyOptional({
    description: 'DID 身份 ID',
    example: 1,
    minimum: 1,
    maximum: 999999999,
  })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  @Max(999999999)
  didId?: number;
}
