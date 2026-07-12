import { IsNotEmpty, IsString, IsOptional, IsInt, Min, IsIn, Matches } from 'class-validator';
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

/**
 * 颁发 SBT 凭证请求 DTO
 */
export class IssueSbtDto {
  @ApiProperty({ description: '用户 ID' })
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'userId 不能为空' })
  userId: number;

  @ApiPropertyOptional({ description: 'DID 记录 ID' })
  @IsInt()
  @IsOptional()
  didId?: number;

  @ApiProperty({ description: '钱包地址 (0x...)' })
  @IsNotEmpty({ message: 'walletAddress 不能为空' })
  @IsString()
  @Matches(/^0x[a-fA-F0-9]{40}$/, { message: 'walletAddress 必须是有效的以太坊地址' })
  walletAddress: string;

  @ApiProperty({ description: '凭证类型', enum: CREDENTIAL_TYPES })
  @IsIn([...CREDENTIAL_TYPES])
  @IsNotEmpty({ message: 'credentialType 不能为空' })
  credentialType: string;

  @ApiPropertyOptional({ description: '凭证等级 standard/gold/platinum' })
  @IsOptional()
  @IsString()
  credentialLevel?: string;

  @ApiPropertyOptional({ description: 'IPFS URI 或 HTTP URL' })
  @IsOptional()
  @IsString()
  metadataUri?: string;

  @ApiPropertyOptional({ description: '颁发者管理员 ID' })
  @IsInt()
  @IsOptional()
  issuedBy?: number;

  @ApiPropertyOptional({ description: '颁发原因备注' })
  @IsOptional()
  @IsString()
  reason?: string;
}
