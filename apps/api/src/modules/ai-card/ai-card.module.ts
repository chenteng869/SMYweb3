import { Module } from '@nestjs/common';
import { AiCardController } from './ai-card.controller';
import { AiCardService } from './ai-card.service';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Module({
  controllers: [AiCardController],
  providers: [AiCardService, PrismaService, AuditService],
})
export class AiCardModule {}
