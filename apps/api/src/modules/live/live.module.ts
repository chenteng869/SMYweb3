import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { LiveService } from './live.service';
import { LiveStreamService } from './live-stream.service';
import { LiveController } from './live.controller';
import { PrismaService } from '../../common/prisma.service';

@Module({
  imports: [ConfigModule],
  controllers: [LiveController],
  providers: [LiveService, LiveStreamService, PrismaService],
  exports: [LiveService, LiveStreamService],
})
export class LiveModule {}
