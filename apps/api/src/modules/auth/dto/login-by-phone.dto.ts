import { IsString, IsNotEmpty, IsMobilePhone, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginByPhoneDto {
  @ApiProperty({
    example: '13800138000',
    description: '手机号码（中国大陆 11 位）',
    pattern: '^1[3-9]\\d{9}$',
    minLength: 11,
    maxLength: 11,
  })
  @IsString()
  @IsNotEmpty({ message: 'phone 不能为空' })
  @IsMobilePhone('zh-CN', {}, { message: 'phone 必须是有效的中国大陆手机号' })
  @Matches(/^1[3-9]\d{9}$/, { message: 'phone 格式无效' })
  phone: string;

  @ApiProperty({
    example: '123456',
    description: '短信验证码（6位数字）',
    pattern: '^\\d{6}$',
    minLength: 6,
    maxLength: 6,
  })
  @IsString()
  @IsNotEmpty({ message: 'code 不能为空' })
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}
