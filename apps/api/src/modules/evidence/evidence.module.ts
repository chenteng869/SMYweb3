import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { EvidenceService } from './evidence.service';
import { EvidenceController } from './evidence.controller';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';
import { BlockchainModule } from '../blockchain/blockchain.module';

@Module({
  imports: [ConfigModule, forwardRef(() => BlockchainModule)],
  controllers: [EvidenceController],
  providers: [EvidenceService, PrismaService, MinioService],
  exports: [EvidenceService],
})
export class EvidenceModule {}
