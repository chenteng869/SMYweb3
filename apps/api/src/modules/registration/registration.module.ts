import { Module } from '@nestjs/common';
import { RegistrationController } from './registration.controller';
import { RegistrationService } from './registration.service';
import { RegistrationFsmController } from './registration-fsm.controller';
import { RegistrationFsmService } from './registration-fsm.service';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [RegistrationController, RegistrationFsmController],
  providers: [RegistrationService, RegistrationFsmService, PrismaService],
  exports: [RegistrationService, RegistrationFsmService],
})
export class RegistrationModule {}
