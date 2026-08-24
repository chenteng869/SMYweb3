import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsOptional, IsString, Matches, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class RegisterDidDto {
  @ApiProperty({
    description: '关联用户 ID（业务系统主键）',
    example: 1001,
    minimum: 1,
    maximum: 999999999,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  @IsNotEmpty({ message: 'userId 不能为空' })
  userId: number;

  @ApiPropertyOptional({
    description: '主钱包地址（Ethereum 0x + 40 位 hex，不传则由服务端生成）',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
    minLength: 42,
    maxLength: 42,
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: 'primaryWallet 必须是有效的以太坊地址' })
  primaryWallet?: string;
}
