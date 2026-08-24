import { Module } from '@nestjs/common';
import { ConfigService, ConfigModule } from '@nestjs/config';
import { DidService } from './did.service';
import { DidController } from './did.controller';
import { DidN8nWebhooksController } from './did-n8n-webhooks.controller';
import { DidBpmStubsController } from './did-bpm-stubs.controller';
import { DidBpmStubsService } from './did-bpm-stubs.service';
import { PrismaService } from '../../common/prisma.service';
import { BlockchainModule } from '../blockchain/blockchain.module';

@Module({
  imports: [ConfigModule, BlockchainModule],
  providers: [DidService, PrismaService, DidBpmStubsService],
  controllers: [DidController, DidN8nWebhooksController, DidBpmStubsController],
  exports: [DidService],
})
export class DidModule {}
