import { Controller, Post, Get, Body, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { BaiduOcrService } from './baidu-ocr.service';
import {
  IdCardOcrDto,
  PassportOcrDto,
  DriverLicenseOcrDto,
  BankCardOcrDto,
  InvoiceOcrDto,
  GeneralOcrDto,
  TableOcrDto,
  PdfOcrDto,
} from './dto/ocr.dto';

/**
 * AI 文字识别控制器
 *
 * 提供基于百度智能云 OCR 的各类文档识别接口，
 * 包括证件、票据、通用文字、表格等多种场景。
 */
@ApiTags('AI 文字识别 (OCR)')
@Controller('ocr')
export class OcrController {
  constructor(private readonly ocrService: BaiduOcrService) {}

  /** 身份证识别 */
  @Post('id-card')
  @ApiOperation({ summary: '身份证识别', description: '识别身份证正反面的关键字段' })
  async recognizeIdCard(@Body() dto: IdCardOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizeIdCard(imageBuffer, (dto.side || 'front') as 'front' | 'back');
  }

  /** 护照识别 */
  @Post('passport')
  @ApiOperation({ summary: '护照识别', description: '识别护照关键信息' })
  async recognizePassport(@Body() dto: PassportOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizePassport(imageBuffer);
  }

  /** 驾驶证识别 */
  @Post('driver-license')
  @ApiOperation({ summary: '驾驶证识别', description: '识别驾驶证信息' })
  async recognizeDriverLicense(@Body() dto: DriverLicenseOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizeDriverLicense(imageBuffer);
  }

  /** 银行卡识别 */
  @Post('bank-card')
  @ApiOperation({ summary: '银行卡识别', description: '识别银行卡号和银行信息' })
  async recognizeBankCard(@Body() dto: BankCardOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizeBankCard(imageBuffer);
  }

  /** 发票识别 */
  @Post('invoice')
  @ApiOperation({ summary: '发票识别', description: '识别增值税发票/电子发票等信息' })
  async recognizeInvoice(@Body() dto: InvoiceOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizeInvoice(imageBuffer, dto.invoiceType || 'vat');
  }

  /** 通用文字识别 */
  @Post('general')
  @ApiOperation({ summary: '通用文字识别', description: '返回文本块坐标和内容' })
  async recognizeGeneral(@Body() dto: GeneralOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizeGeneral(imageBuffer, dto.languageType || 'CHN_ENG');
  }

  /** 表格识别 */
  @Post('table')
  @ApiOperation({ summary: '表格识别', description: '将图片中的表格转为结构化数据' })
  async recognizeTable(@Body() dto: TableOcrDto) {
    const imageBuffer = dto.imageBase64
      ? Buffer.from(dto.imageBase64, 'base64')
      : dto.imageUrl || '';
    return this.ocrService.recognizeTable(imageBuffer);
  }

  /** PDF OCR */
  @Post('pdf')
  @ApiOperation({ summary: 'PDF 文档 OCR', description: '将PDF转图片后逐页识别' })
  async pdfToImages(@Body() dto: PdfOcrDto) {
    const pdfBuffer = Buffer.from(dto.pdfBase64, 'base64');
    return this.ocrService.pdfToImages(pdfBuffer, dto.password);
  }

  /** 用量统计 */
  @Get('stats')
  @ApiOperation({ summary: 'OCR 用量统计', description: '获取各类型 OCR 调用统计' })
  async getStats() {
    return this.ocrService.getUsageStats();
  }
}
