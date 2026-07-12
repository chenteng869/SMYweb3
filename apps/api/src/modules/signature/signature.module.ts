import { Module, forwardRef } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SignatureController } from './signature.controller';
import { SignatureService } from './signature.service';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';
import { BlockchainModule } from '../blockchain/blockchain.module';

@Module({
  imports: [ConfigModule, forwardRef(() => BlockchainModule)],
  controllers: [SignatureController],
  providers: [SignatureService, PrismaService, MinioService],
  exports: [SignatureService],
})
export class SignatureModule {}
