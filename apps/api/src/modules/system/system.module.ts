import { Module } from '@nestjs/common';
import { SystemService } from './system.service';
import { SystemController } from './system.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { ConfigValidationService } from '../../common/config-validation.service';

@Module({
  providers: [SystemService, PrismaService, AuditService, ConfigValidationService],
  controllers: [SystemController],
})
export class SystemModule {}
