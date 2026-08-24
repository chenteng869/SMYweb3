import { Module, Global } from '@nestjs/common';
import { LedgerService } from './ledger.service';
import { PrismaService } from '../../common/prisma.service';

@Global()
@Module({
  providers: [LedgerService, PrismaService],
  exports: [LedgerService],
})
export class LedgerModule {}
