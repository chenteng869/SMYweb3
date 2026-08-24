import { Module } from '@nestjs/common';
import { UsersService } from './users.service';
import { UsersController } from './users.controller';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule], // 需要 TokenBlacklistService 支持"强制下线"
  providers: [UsersService, PrismaService, AuditService],
  controllers: [UsersController],
})
export class UsersModule {}
