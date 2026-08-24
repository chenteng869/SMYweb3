import { IsString, IsOptional, IsEnum, IsNumber, Min, Max, MaxLength, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * 开始 KYC 认证请求 DTO
 */
export class CreateKycDto {
  @ApiProperty({
    description: '审核级别名称',
    example: 'basic-kyc-level',
    minLength: 1,
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @Min(1)
  @MaxLength(64)
  levelName?: string = 'basic-kyc-level';

  @ApiPropertyOptional({
    description: 'DID 身份 ID',
    example: 1,
    minimum: 1,
    maximum: 1_000_000_000,
  })
  @IsOptional()
  @IsNumber()
  @Type(() => Number)
  @Min(1)
  @Max(1_000_000_000)
  didId?: number;
}
