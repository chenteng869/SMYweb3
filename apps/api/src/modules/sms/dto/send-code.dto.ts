import { IsString, IsMobilePhone, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class SendCodeDto {
  @ApiProperty({ example: '13800138000', description: '手机号码' })
  @IsString()
  @IsMobilePhone('zh-CN')
  phone: string;
}
