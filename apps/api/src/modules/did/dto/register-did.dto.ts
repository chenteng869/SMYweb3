import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Min,
} from 'class-validator';

export class RegisterDidDto {
  @ApiProperty({
    description: '用户 ID（已通过 JWT 认证时亦可省略以从 token 推断）',
    example: 1,
    minimum: 1,
  })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'userId 不能为空' })
  userId: number;

  @ApiPropertyOptional({
    description: '主钱包地址（0x + 40 位十六进制），与 DID 主控密钥绑定',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'primaryWallet 必须是有效的以太坊地址',
  })
  primaryWallet?: string;
}
