/**
 * 创建支付 DTO
 * 定义创建支付请求的参数结构
 */

import {
  IsNotEmpty,
  IsNumber,
  IsString,
  IsOptional,
  IsObject,
  Max,
  Min,
  IsIn,
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidateNested,
  IsEmail,
  IsPhoneNumber,
  MaxLength,
  Matches,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/** 自定义 IsUrl 验证器（class-validator 内置的 IsUrl 要求严格格式，这里放宽校验） */
@ValidatorConstraint({ name: 'isUrl', async: false })
class IsUrlConstraint implements ValidatorConstraintInterface {
  validate(value: unknown): boolean {
    if (!value) return true;
    try {
      new URL(value as string);
      return true;
    } catch {
      return false;
    }
  }
  defaultMessage(): string {
    return 'URL 格式无效';
  }
}

function IsUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      target: object.constructor,
      propertyName,
      options: validationOptions,
      constraints: [],
      validator: IsUrlConstraint,
    });
  };
}

/**
 * 支付客户信息（嵌套 DTO）
 * 通过 @Type(() => CustomerInfoDto) 与 @ValidateNested() 让 Swagger 正确展开
 */
export class CustomerInfoDto {
  @ApiPropertyOptional({
    description: '客户邮箱',
    example: 'user@example.com',
    maxLength: 100,
  })
  @IsOptional()
  @IsEmail({}, { message: 'email 格式不正确' })
  @MaxLength(100)
  email?: string;

  @ApiPropertyOptional({
    description: '客户姓名',
    example: '张三',
    maxLength: 50,
  })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  name?: string;

  @ApiPropertyOptional({
    description: '客户手机号（E.164 国际格式，含国家码）',
    example: '+8613800138000',
    pattern: '^\\+[1-9]\\d{1,14}$',
  })
  @IsOptional()
  @IsString()
  @Matches(/^\+[1-9]\d{1,14}$/, { message: 'phone 必须为 E.164 国际格式' })
  phone?: string;

  @ApiPropertyOptional({
    description: '客户 IP（反欺诈风控使用，IPv4/IPv6）',
    example: '203.0.113.42',
    pattern: '^([0-9]{1,3}\\.){3}[0-9]{1,3}$|^([0-9a-fA-F:]+)$',
    minLength: 7,
    maxLength: 45,
  })
  @IsOptional()
  @IsString()
  @MaxLength(45)
  @Matches(/^([0-9]{1,3}\.){3}[0-9]{1,3}$|^([0-9a-fA-F:]+)$/, {
    message: 'ip 必须是有效的 IPv4 或 IPv6',
  })
  ip?: string;

  @ApiPropertyOptional({
    description: '客户所在国家/地区 ISO 代码',
    example: 'CN',
    minLength: 2,
    maxLength: 2,
  })
  @IsOptional()
  @IsString()
  @MaxLength(2)
  countryCode?: string;
}

export class CreatePaymentDto {
  /** 用户 ID */
  @ApiProperty({ description: '用户 ID', example: 1, minimum: 1 })
  @IsNotEmpty({ message: '用户 ID 不能为空' })
  @Type(() => Number)
  @IsNumber({}, { message: '用户 ID 必须为数字' })
  @Min(1)
  userId!: number;

  /** 支付金额 */
  @ApiProperty({ description: '支付金额', example: 99.99, minimum: 0.01, maximum: 1e9 })
  @IsNotEmpty({ message: '支付金额不能为空' })
  @IsNumber({}, { message: '金额必须为数字' })
  @Min(0.01, { message: '金额必须大于 0.01' })
  @Max(1_000_000_000, { message: '金额超出上限' })
  amount!: number;

  /** 货币代码 */
  @ApiProperty({
    description: '货币代码（ISO 4217 / 稳定币符号）',
    example: 'USD',
    enum: ['USD', 'EUR', 'BRL', 'SGD', 'CNY', 'USDT', 'MYR', 'THB'],
  })
  @IsNotEmpty({ message: '货币不能为空' })
  @IsString({ message: '货币必须为字符串' })
  currency!: string;

  /** 支付渠道（可选，不传则自动路由） */
  @ApiPropertyOptional({
    description: '指定支付渠道（不传则自动路由）',
    enum: ['STRIPE', 'USDT_TRC20', 'PIX', 'GRABPAY', 'WIRE'],
    example: 'STRIPE',
  })
  @IsOptional()
  @IsString()
  channel?: string;

  /** 订单号（可选，用于幂等性检查） */
  @ApiPropertyOptional({
    description: '业务订单号（用于幂等性检查）',
    example: 'PAY-20260618-ABC123',
    maxLength: 64,
  })
  @IsOptional()
  @IsString()
  @MaxLength(64)
  orderNo?: string;

  /** 支付描述 */
  @ApiPropertyOptional({
    description: '支付描述/订单标题',
    example: 'WOPC 企业会员订阅',
    maxLength: 200,
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  /** 扩展元数据 */
  @ApiPropertyOptional({
    description: '扩展元数据 JSON',
    example: { planId: 1, months: 12 },
  })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  /** 支付成功回调 URL */
  @ApiPropertyOptional({
    description: '支付成功后跳转 URL',
    example: 'https://app.wopc.com/payment/success',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsUrl({ message: 'returnUrl 格式不正确' })
  returnUrl?: string;

  /** 取消支付 URL */
  @ApiPropertyOptional({
    description: '取消支付后跳转 URL',
    example: 'https://app.wopc.com/payment/cancel',
    maxLength: 500,
  })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  @IsUrl({ message: 'cancelUrl 格式不正确' })
  cancelUrl?: string;

  /** 客户信息（嵌套 DTO） */
  @ApiPropertyOptional({
    description: '客户信息（嵌套结构）',
    type: () => CustomerInfoDto,
  })
  @IsOptional()
  @ValidateNested()
  @Type(() => CustomerInfoDto)
  customerInfo?: CustomerInfoDto;
}
