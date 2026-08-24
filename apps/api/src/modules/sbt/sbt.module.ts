import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SbtService } from './sbt.service';
import { SbtController } from './sbt.controller';
import { PrismaService } from '../../common/prisma.service';
import { BlockchainModule } from '../blockchain/blockchain.module';

@Module({
  imports: [ConfigModule, BlockchainModule],
  providers: [SbtService, PrismaService],
  controllers: [SbtController],
  exports: [SbtService],
})
export class SbtModule {}
