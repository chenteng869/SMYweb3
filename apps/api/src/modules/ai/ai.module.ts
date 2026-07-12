import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiService } from './ai.service';
import { AiController } from './ai.controller';
import { AiChatController } from './ai-chat.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { LlmModule } from '../ai-models/llm/llm.module';

@Module({
  imports: [LlmModule],
  providers: [AiService, PrismaService, AuditService, ConfigService],
  controllers: [AiController, AiChatController],
  exports: [AiService],
})
export class AiModule {}
