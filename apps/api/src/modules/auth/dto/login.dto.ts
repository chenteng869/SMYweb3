import { IsString, MinLength, MaxLength, Matches } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

/**
 * 账号密码登录 DTO（P0）
 *
 * 安全约束：
 *  - username: 4-64 字符
 *  - password: 8-32 字符
 */
export class LoginDto {
  @ApiProperty({
    description: '用户名（4-64 字符，支持手机号 / 邮箱 / 账号）',
    example: '13800138000',
    minLength: 4,
    maxLength: 64,
  })
  @IsString()
  @MinLength(4, { message: 'username 至少 4 字符' })
  @MaxLength(64, { message: 'username 不能超过 64 字符' })
  username: string;

  @ApiProperty({
    description: '密码（8-32 字符，建议包含大小写字母+数字）',
    example: 'Passw0rd!2026',
    minLength: 8,
    maxLength: 32,
    pattern: '^(?=.*[A-Za-z])(?=.*\\d).{8,32}$',
  })
  @IsString()
  @MinLength(8, { message: 'password 至少 8 字符' })
  @MaxLength(32, { message: 'password 不能超过 32 字符' })
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).{8,32}$/, {
    message: 'password 必须包含字母和数字',
  })
  password: string;
}
