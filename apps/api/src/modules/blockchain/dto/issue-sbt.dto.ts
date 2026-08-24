import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsIn,
  Matches,
  MaxLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 凭证类型常量 */
export const CREDENTIAL_TYPES = [
  'KYC_VERIFIED',
  'MEMBER',
  'VIP',
  'MERCHANT',
  'AML_CLEARED',
  'GOVERNMENT',
] as const;
export type CredentialType = (typeof CREDENTIAL_TYPES)[number];

/** 凭证等级常量 */
export const CREDENTIAL_LEVELS = ['standard', 'gold', 'platinum'] as const;

/**
 * 颁发 SBT 凭证请求 DTO
 */
export class IssueSbtDto {
  @ApiProperty({ description: '用户 ID', example: 1, minimum: 1, maximum: 1_000_000_000 })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'userId 不能为空' })
  userId: number;

  @ApiPropertyOptional({
    description: 'DID 记录 ID',
    example: 1,
    minimum: 1,
    maximum: 1_000_000_000,
  })
  @IsInt()
  @Min(1)
  @IsOptional()
  didId?: number;

  @ApiProperty({
    description: '钱包地址（0x + 40 位十六进制）',
    example: '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0',
    pattern: '^0x[a-fA-F0-9]{40}$',
    minLength: 42,
    maxLength: 42,
  })
  @IsNotEmpty({ message: 'walletAddress 不能为空' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: 'walletAddress 必须是有效的以太坊地址' })
  walletAddress: string;

  @ApiProperty({
    description: '凭证类型',
    enum: CREDENTIAL_TYPES,
    example: 'KYC_VERIFIED',
  })
  @IsIn([...CREDENTIAL_TYPES])
  @IsNotEmpty({ message: 'credentialType 不能为空' })
  credentialType: string;

  @ApiPropertyOptional({
    description: '凭证等级',
    enum: CREDENTIAL_LEVELS,
    example: 'gold',
  })
  @IsOptional()
  @IsString()
  @IsIn([...CREDENTIAL_LEVELS])
  credentialLevel?: string;

  @ApiPropertyOptional({
    description: 'IPFS URI 或 HTTP URL（≤500 字符）',
    example: 'ipfs://QmXxx...',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  metadataUri?: string;

  @ApiPropertyOptional({
    description: '颁发者管理员 ID',
    example: 1,
    minimum: 1,
    maximum: 1_000_000_000,
  })
  @IsInt()
  @Min(1)
  @Max(1_000_000_000)
  @IsOptional()
  issuedBy?: number;

  @ApiPropertyOptional({
    description: '颁发原因备注（≤500 字符）',
    example: '完成 2026 春季 KYC 审核',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}
