import { IsString, IsOptional, IsEnum, IsNumber } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

/**
 * 开始 KYC 认证请求 DTO
 */
export class CreateKycDto {
  @ApiProperty({ description: '审核级别名称', default: 'basic-kyc-level' })
  @IsOptional()
  @IsString()
  levelName?: string = 'basic-kyc-level';

  @ApiPropertyOptional({ description: 'DID 身份 ID' })
  @IsOptional()
  @IsNumber()
  didId?: number;
}
