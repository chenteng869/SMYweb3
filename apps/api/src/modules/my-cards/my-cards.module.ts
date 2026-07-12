import { Module } from '@nestjs/common';
import { MyCardsController } from './my-cards.controller';
import { MyCardsService } from './my-cards.service';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [MyCardsController],
  providers: [MyCardsService, PrismaService],
})
export class MyCardsModule {}
