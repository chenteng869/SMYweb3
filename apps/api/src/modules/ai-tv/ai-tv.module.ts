import { Module } from '@nestjs/common';
import { AiTvService } from './ai-tv.service';
import { AiTvController } from './ai-tv.controller';
import { PrismaService } from '../../common/prisma.service';
import { AiModule } from '../ai/ai.module';
import { TtsModule } from '../tts/tts.module';

@Module({
  imports: [AiModule, TtsModule],
  providers: [AiTvService, PrismaService],
  controllers: [AiTvController],
})
export class AiTvModule {}
