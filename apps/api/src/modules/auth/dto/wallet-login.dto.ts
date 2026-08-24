import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';

/**
 * 钱包登录请求 DTO
 * 验证流程：钱包签名 nonce，服务端校验签名 → 登录
 */
export class WalletLoginDto {
  @ApiProperty({
    description: '钱包地址（Ethereum 格式 0x + 40 位 hex）',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
    minLength: 42,
    maxLength: 42,
  })
  @IsString()
  @IsNotEmpty({ message: 'walletAddress 不能为空' })
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: 'walletAddress 必须是有效的以太坊地址' })
  walletAddress: string;

  @ApiProperty({
    description: '由服务端下发的随机字符串，前端需用钱包私钥对其签名',
    example: 'a3f9b8e2-7c41-4d5e-9f0a-1b2c3d4e5f6a',
    minLength: 8,
    maxLength: 128,
  })
  @IsString()
  @IsNotEmpty({ message: 'nonce 不能为空' })
  @MinLength(8)
  @MaxLength(128)
  nonce: string;

  @ApiProperty({
    description: '使用钱包私钥对 nonce 签名后的结果（0x 开头的 hex 字符串）',
    example:
      '0x1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6e7f8a9b0c1d',
    minLength: 130,
    maxLength: 132,
    pattern: '^0x[a-fA-F0-9]+$',
  })
  @IsString()
  @IsNotEmpty({ message: 'signature 不能为空' })
  @Matches(/^0x[a-fA-F0-9]+$/, { message: 'signature 必须是 0x 开头的 hex 字符串' })
  @MinLength(130)
  @MaxLength(132)
  signature: string;
}
