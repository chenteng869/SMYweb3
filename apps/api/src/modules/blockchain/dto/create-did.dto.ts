import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsString, IsOptional, Min, Max, Matches } from 'class-validator';
import { Type } from 'class-transformer';

/**
 * 创建 DID（去中心化身份）请求 DTO
 */
export class CreateDidDto {
  @ApiProperty({
    description: '用户 ID（关联业务系统的用户主键）',
    example: 1001,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  userId: number;

  @ApiProperty({
    description: '主钱包地址（Ethereum 0x + 40 位 hex）',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
    minLength: 42,
    maxLength: 42,
  })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: 'primaryWallet 必须是有效的以太坊地址' })
  primaryWallet: string;

  @ApiPropertyOptional({
    description: '控制合约地址（用于代理控制的可选合约地址）',
    example: '0x1234567890123456789012345678901234567890',
    pattern: '^0x[a-fA-F0-9]{40}$',
    minLength: 42,
    maxLength: 42,
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: 'controllerAddress 必须是有效的以太坊地址' })
  controllerAddress?: string;
}
