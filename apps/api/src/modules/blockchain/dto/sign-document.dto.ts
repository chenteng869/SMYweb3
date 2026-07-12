import { IsNotEmpty, IsString, IsOptional, IsInt, Min, IsIn } from 'class-validator';

/**
 * 电子签名请求 DTO
 */
export class SignDocumentDto {
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'documentId 不能为空' })
  documentId: number;

  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'signerDid 不能为空' })
  signerDid: number;

  @IsOptional()
  @IsString()
  @IsIn(['ECDSA', 'EdDSA', 'RSA', 'SM2'], { message: '不支持的签名算法' })
  algorithm?: string; // 默认 ECDSA

  @IsOptional()
  @IsString()
  ipAddress?: string;

  @IsOptional()
  @IsString()
  userAgent?: string;
}

/**
 * 签名验证请求 DTO */
export class VerifySignatureDto {
  @IsInt()
  @Min(1)
  @IsNotEmpty({ message: 'signatureId 不能为空' })
  signatureId: number;
}
