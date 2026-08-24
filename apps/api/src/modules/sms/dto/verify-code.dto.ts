import { IsString, IsMobilePhone, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class VerifyCodeDto {
  @ApiProperty({
    example: '13800138000',
    description: '手机号码（11 位中国大陆手机号）',
    pattern: '^1[3-9]\\d{9}$',
    minLength: 11,
    maxLength: 11,
  })
  @IsString()
  @IsMobilePhone('zh-CN')
  @Matches(/^1[3-9]\d{9}$/, { message: 'phone 必须为有效的中国大陆手机号' })
  phone: string;

  @ApiProperty({
    example: '123456',
    description: '6 位数字验证码',
    minLength: 6,
    maxLength: 6,
    pattern: '^\\d{6}$',
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}
