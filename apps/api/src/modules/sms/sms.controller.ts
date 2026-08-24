import { Controller, Body, Post } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { SmsService } from './sms.service';
import { SendCodeDto } from './dto/send-code.dto';
import { VerifyCodeDto } from './dto/verify-code.dto';
import { Public } from '../../common/guards/jwt-auth.guard';

@ApiTags('📱 短信服务')
@Controller('sms')
export class SmsController {
  constructor(private smsService: SmsService) {}

  @Public()
  @Post('send-code')
  @ApiOperation({ summary: '发送短信验证码' })
  @ApiResponse({ status: 200, description: '验证码发送成功' })
  @ApiResponse({ status: 400, description: '参数错误或操作频繁' })
  async sendCode(@Body() dto: SendCodeDto) {
    return this.smsService.sendCode(dto.phone, 'register');
  }

  @Public()
  @Post('verify-code')
  @ApiOperation({ summary: '验证短信验证码' })
  @ApiResponse({ status: 200, description: '验证结果' })
  async verifyCode(@Body() dto: VerifyCodeDto) {
    const valid = await this.smsService.verifyCode(dto.phone, dto.code, 'register');
    return { valid };
  }
}
