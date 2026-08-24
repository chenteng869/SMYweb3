import { Module } from '@nestjs/common';
import { MetricsController } from './metrics.controller';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [MetricsController],
  providers: [PrismaService],
})
export class MetricsModule {}
