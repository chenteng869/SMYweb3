import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { SmsController } from './sms.controller';
import { SmsService } from './sms.service';
import { RedisService } from '../../common/services/redis.service';

@Module({
  imports: [ConfigModule],
  controllers: [SmsController],
  providers: [SmsService, RedisService],
  exports: [SmsService, RedisService],
})
export class SmsModule {}
