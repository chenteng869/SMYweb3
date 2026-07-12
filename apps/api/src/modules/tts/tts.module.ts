import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { VolcengineTtsService } from './volcengine-tts.service';
import { TtsController } from './tts.controller';
import { PrismaService } from '../../common/prisma.service';

@Module({
  imports: [ConfigModule],
  controllers: [TtsController],
  providers: [VolcengineTtsService, PrismaService],
  exports: [VolcengineTtsService],
})
export class TtsModule {}
