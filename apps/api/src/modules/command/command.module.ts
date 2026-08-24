import { Module } from '@nestjs/common';
import { CommandController } from './command.controller';
import { CommandService } from './command.service';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuditService } from '../../common/audit.service';
import { PrismaService } from '../../common/prisma.service';

/**
 * 指挥台告警模块
 *
 * 提供"大屏指挥台 → 实时告警"页的 4 个 REST 端点。
 * 实现方式：复用 NotificationsService（基于 Notification 表），
 * 严重等级通过 notification.type ∈ {warning, error} 表达。
 *
 * 不引入新表，无 Prisma migration。
 */
@Module({
  imports: [NotificationsModule],
  controllers: [CommandController],
  providers: [CommandService, AuditService, PrismaService],
})
export class CommandModule {}
