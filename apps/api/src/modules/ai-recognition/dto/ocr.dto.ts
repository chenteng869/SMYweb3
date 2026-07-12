import { IsOptional, IsString, IsIn } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';

/** OCR 证件面类型 */
export const OCR_ID_CARD_SIDES = ['front', 'back'] as const;
export type OcrIdCardSide = (typeof OCR_ID_CARD_SIDES)[number];

/** OCR 请求基础 DTO */
export class OcrBaseDto {
  /** 图片 Base64 编码或 URL（二选一） */
  @IsOptional()
  @IsString()
  imageBase64?: string;

  @IsOptional()
  @IsString()
  imageUrl?: string;
}

/** 身份证 OCR DTO */
export class IdCardOcrDto extends OcrBaseDto {
  @ApiPropertyOptional({ description: '证件面类型', enum: OCR_ID_CARD_SIDES })
  @IsOptional()
  @IsIn([...OCR_ID_CARD_SIDES])
  side?: string;
}

/** 护照 OCR DTO */
export class PassportOcrDto extends OcrBaseDto {}

/** 驾驶证 OCR DTO */
export class DriverLicenseOcrDto extends OcrBaseDto {}

/** 银行卡 OCR DTO */
export class BankCardOcrDto extends OcrBaseDto {}

/** 发票 OCR DTO */
export class InvoiceOcrDto extends OcrBaseDto {
  @IsOptional()
  @IsString()
  invoiceType?: string; // vat/special/electronic/roll
}

/** 通用文字识别 DTO */
export class GeneralOcrDto extends OcrBaseDto {
  @IsOptional()
  @IsString()
  languageType?: string; // CHN_ENG/ENG/JAP/KOR 等
}

/** 表格识别 DTO */
export class TableOcrDto extends OcrBaseDto {}

/** PDF OCR DTO */
export class PdfOcrDto {
  @IsString()
  pdfBase64: string; // PDF 的 Base64 编码

  @IsOptional()
  @IsString()
  password?: string; // PDF 密码（如有）
}
