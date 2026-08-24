import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

/**
 * 钱包签名登录 DTO
 *
 * 安全约束（P0）：
 *  - walletAddress: 必须为 0x + 40 位十六进制（EIP-55 校验和大小写不敏感）
 *  - nonce: 8-64 字符，防重放
 *  - signature: 必须为 0x + 130 位十六进制（ECDSA 65 字节签名）
 */
export class WalletLoginDto {
  @ApiProperty({
    description: '以太坊钱包地址（0x + 40 位十六进制）',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
    minLength: 42,
    maxLength: 42,
  })
  @IsString()
  @IsNotEmpty({ message: 'walletAddress 不能为空' })
  @Matches(/^0x[a-fA-F0-9]{40}$/, {
    message: 'walletAddress 必须是有效的以太坊地址（0x + 40 位十六进制）',
  })
  walletAddress: string;

  @ApiProperty({
    description: '一次性随机数（8-64 字符），由后端下发并保存，用于防重放',
    example: '7f3a9b2e8c4d1f6a',
    minLength: 8,
    maxLength: 64,
  })
  @IsString()
  @IsNotEmpty({ message: 'nonce 不能为空' })
  @MinLength(8, { message: 'nonce 长度至少 8 字符' })
  @MaxLength(64, { message: 'nonce 长度不能超过 64 字符' })
  nonce: string;

  @ApiProperty({
    description: '钱包对 nonce 的 ECDSA 签名结果（0x + 130 位十六进制）',
    example:
      '0x' + 'a'.repeat(130),
    pattern: '^0x[a-fA-F0-9]{130}$',
    minLength: 132,
    maxLength: 132,
  })
  @IsString()
  @IsNotEmpty({ message: 'signature 不能为空' })
  @Matches(/^0x[a-fA-F0-9]{130}$/, {
    message: 'signature 必须是 0x + 130 位十六进制的 ECDSA 签名',
  })
  signature: string;
}
