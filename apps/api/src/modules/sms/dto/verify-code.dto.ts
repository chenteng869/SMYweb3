import { IsString, IsMobilePhone, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyCodeDto {
  @ApiProperty({ example: '13800138000', description: '手机号码' })
  @IsString()
  @IsMobilePhone('zh-CN')
  phone: string;

  @ApiProperty({ example: '123456', description: '6位数字验证码' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}
