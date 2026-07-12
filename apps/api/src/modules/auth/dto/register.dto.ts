import { IsString, IsOptional, MinLength, Length, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: '13800138000', description: '手机号码' })
  @IsString()
  phone: string;

  @ApiProperty({ example: '123456', description: '密码（至少6位）' })
  @IsString()
  @MinLength(6)
  password: string;

  @ApiProperty({ example: '123456', description: '短信验证码（6位数字）' })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;

  @ApiPropertyOptional({ example: 'INVABC123', description: '邀请码（可选）' })
  @IsOptional()
  @IsString()
  inviteCode?: string;

  @ApiPropertyOptional({ example: '张三', description: '昵称（可选）' })
  @IsOptional()
  @IsString()
  name?: string;
}
