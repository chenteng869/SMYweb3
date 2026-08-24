import { IsString, IsOptional, IsObject } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * AML 筛查请求 DTO
 */
export class AmlScreenDto {
  @ApiPropertyOptional({ description: '用户全名' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiPropertyOptional({ description: '出生日期 YYYY-MM-DD' })
  @IsOptional()
  @IsString()
  dateOfBirth?: string;

  @ApiPropertyOptional({ description: '国籍国家代码' })
  @IsOptional()
  @IsString()
  nationality?: string;

  @ApiPropertyOptional({ description: '国家代码' })
  @IsOptional()
  @IsString()
  country?: string;

  @ApiPropertyOptional({ description: '城市' })
  @IsOptional()
  @IsString()
  city?: string;

  @ApiPropertyOptional({ description: '详细地址' })
  @IsOptional()
  @IsString()
  address?: string;

  @ApiPropertyOptional({ description: '钱包地址' })
  @IsOptional()
  @IsString()
  walletAddress?: string;
}
