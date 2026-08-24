import {
  IsNotEmpty,
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  MaxLength,
  MinLength,
  IsIn,
  Matches,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';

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

/**
 * 颁发 SBT 凭证请求 DTO
 */
export class IssueSbtDto {
  @ApiProperty({ description: '用户 ID', example: 1001, minimum: 1, maximum: 999999999 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  @IsNotEmpty({ message: 'userId 不能为空' })
  userId: number;

  @ApiPropertyOptional({ description: 'DID 记录 ID', example: 7, minimum: 1, maximum: 999999999 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  didId?: number;

  @ApiProperty({
    description: '钱包地址 (0x + 40 位 hex)',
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
    description: '凭证等级 standard/gold/platinum',
    example: 'gold',
    pattern: '^(standard|gold|platinum)$',
    minLength: 1,
    maxLength: 16,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(16)
  @Matches(/^(standard|gold|platinum)$/, {
    message: 'credentialLevel 必须为 standard/gold/platinum',
  })
  credentialLevel?: string;

  @ApiPropertyOptional({
    description: '元数据 URI（ipfs:// 或 https://）',
    example: 'ipfs://QmTzQ1Nj5an1bN5suuH9g9C4e3BcDeL4y7JxZSZSDgKx8n',
    pattern: '^(ipfs://[A-Za-z0-9]+|https?://[\\w.-]+(?:/\\S*)?)$',
    maxLength: 1024,
  })
  @IsOptional()
  @IsString()
  @MaxLength(1024)
  @Matches(/^(ipfs:\/\/[A-Za-z0-9]+|https?:\/\/[\w.-]+(?:\/\S*)?)$/, {
    message: 'metadataUri 必须是 ipfs:// 或 http(s):// URL',
  })
  metadataUri?: string;

  @ApiPropertyOptional({
    description: '颁发者管理员 ID',
    example: 1,
    minimum: 1,
    maximum: 999999999,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(999999999)
  issuedBy?: number;

  @ApiPropertyOptional({
    description: '颁发原因备注',
    example: 'KYC 审核通过',
    minLength: 1,
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  reason?: string;
}
