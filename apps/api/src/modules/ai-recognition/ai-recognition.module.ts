import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BaiduOcrService } from './baidu-ocr.service';
import { OcrController } from './ocr.controller';
import { PrismaService } from '../../common/prisma.service';

@Module({
  imports: [ConfigModule],
  controllers: [OcrController],
  providers: [BaiduOcrService, PrismaService],
  exports: [BaiduOcrService],
})
export class AiRecognitionModule {}
