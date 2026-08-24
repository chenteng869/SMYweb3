import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

/**
 * 注册 DID 请求 DTO
 */
export class CreateDidDto {
  @ApiProperty({
    description: '用户 ID（必须 ≥1）',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'userId 不能为空' })
  userId: number;

  @ApiPropertyOptional({
    description: '主钱包地址（0x + 40 位十六进制）',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'primaryWallet 必须是有效的以太坊地址',
  })
  primaryWallet?: string;

  @ApiPropertyOptional({
    description: 'DID 控制器地址（0x + 40 位十六进制），可独立于 primaryWallet',
    example: '0x5aAeb6053F3E94C9b9A09f33669435E7Ef1BeAed',
    pattern: '^0x[a-fA-F0-9]{40}$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'controllerAddress 必须是有效的以太坊地址',
  })
  controllerAddress?: string;
}
