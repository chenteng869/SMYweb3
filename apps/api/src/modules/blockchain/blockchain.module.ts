import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { BlockchainController } from './blockchain.controller';
import { BlockchainService } from './blockchain.service';
import { EvidenceModule } from '../evidence/evidence.module';
import { SignatureModule } from '../signature/signature.module';
import { PrismaService } from '../../common/prisma.service';

@Module({
  imports: [ConfigModule, EvidenceModule, SignatureModule],
  controllers: [BlockchainController],
  providers: [BlockchainService, PrismaService],
  exports: [BlockchainService],
})
export class BlockchainModule {}
