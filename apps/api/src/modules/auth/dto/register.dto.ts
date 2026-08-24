import {
  IsString,
  IsOptional,
  IsNotEmpty,
  MinLength,
  MaxLength,
  Length,
  Matches,
  IsMobilePhone,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RegisterDto {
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
    example: 'P@ssw0rd!2026',
    description: '密码（8-32 位，必须含字母+数字，可含特殊字符）',
    minLength: 8,
    maxLength: 32,
    pattern: '^(?=.*[A-Za-z])(?=.*\\d)[A-Za-z\\d!@#$%^&*()_+\\-=\\[\\]{};\':"\\\\|,.<>\\/?]{8,32}$',
  })
  @IsString()
  @IsNotEmpty({ message: 'password 不能为空' })
  @MinLength(8, { message: 'password 至少 8 位' })
  @MaxLength(32, { message: 'password 不能超过 32 位' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d)[A-Za-z\d!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]{8,32}$/, {
    message: 'password 必须同时包含字母和数字',
  })
  password: string;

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

  @ApiPropertyOptional({
    example: 'INVABC123',
    description: '邀请码（可选，6-16 位字母+数字）',
    minLength: 6,
    maxLength: 16,
    pattern: '^[A-Z0-9]{6,16}$',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(16)
  @Matches(/^[A-Z0-9]{6,16}$/, { message: 'inviteCode 必须为 6-16 位大写字母或数字' })
  inviteCode?: string;

  @ApiPropertyOptional({
    example: '张三',
    description: '昵称（可选，2-32 字符）',
    minLength: 2,
    maxLength: 32,
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(32)
  name?: string;
}
