import { IsString, IsOptional, MinLength, MaxLength, Length, Matches } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({
    example: '13800138000',
    description: '手机号码（11 位中国大陆手机号）',
    pattern: '^1[3-9]\\d{9}$',
    minLength: 11,
    maxLength: 11,
  })
  @IsString()
  @Matches(/^1[3-9]\d{9}$/, { message: 'phone 必须为有效的中国大陆手机号' })
  phone: string;

  @ApiProperty({
    example: 'Passw0rd!2026',
    description: '密码（8-32 字符，包含字母与数字）',
    minLength: 8,
    maxLength: 32,
    pattern: '^(?=.*[A-Za-z])(?=.*\\d).{8,32}$',
  })
  @IsString()
  @MinLength(8, { message: 'password 至少 8 字符' })
  @MaxLength(32, { message: 'password 不能超过 32 字符' })
  password: string;

  @ApiProperty({
    example: '123456',
    description: '短信验证码（6 位数字）',
    minLength: 6,
    maxLength: 6,
    pattern: '^\\d{6}$',
  })
  @IsString()
  @Length(6, 6)
  @Matches(/^\d{6}$/)
  code: string;

  @ApiPropertyOptional({
    example: 'INVABC123',
    description: '邀请码（可选，6-16 字符）',
    minLength: 6,
    maxLength: 16,
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(16)
  inviteCode?: string;

  @ApiPropertyOptional({
    example: '张三',
    description: '昵称（可选，2-20 字符）',
    minLength: 2,
    maxLength: 20,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  name?: string;
}
