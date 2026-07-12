import { IsString, Length, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginByPhoneDto {
  @ApiProperty({ example: '13800138000', description: '手机号码' })
  @IsString()
  phone: string;

  @ApiProperty({ example: '123456', description: '短信验证码（6位数字）' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;
}
