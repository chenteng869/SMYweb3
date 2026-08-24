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
  MinLength,
  MaxLength,
  Matches,
  IsIn,
  registerDecorator,
  ValidationOptions,
  ValidatorConstraint,
  ValidatorConstraintInterface,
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

export class CreatePaymentDto {
  /** 用户 ID */
  @ApiProperty({
    description: '用户 ID（业务系统主键）',
    example: 1001,
    minimum: 1,
    maximum: 999999999,
  })
  @IsNotEmpty({ message: '用户 ID 不能为空' })
  @Type(() => Number)
  @IsNumber({}, { message: '用户 ID 必须为数字' })
  @Min(1, { message: 'userId 必须 >= 1' })
  @Max(999999999, { message: 'userId 超出合法范围' })
  userId!: number;

  /** 支付金额 */
  @ApiProperty({
    description: '支付金额',
    example: 99.99,
    minimum: 0.01,
    maximum: 10000000,
  })
  @IsNotEmpty({ message: '支付金额不能为空' })
  @IsNumber({}, { message: '金额必须为数字' })
  @Min(0.01, { message: '金额必须大于 0.01' })
  @Max(10000000, { message: '单笔金额上限 1000 万' })
  amount!: number;

  /** 货币代码 */
  @ApiProperty({
    description: '货币代码',
    example: 'USD',
    enum: ['USD', 'EUR', 'BRL', 'SGD', 'CNY', 'USDT', 'MYR', 'THB'],
  })
  @IsNotEmpty({ message: '货币不能为空' })
  @IsString({ message: '货币必须为字符串' })
  currency!: string;

  /** 支付渠道（可选，不传则自动路由） */
  @ApiPropertyOptional({
    description: '指定支付渠道',
    enum: ['STRIPE', 'USDT_TRC20', 'PIX', 'GRABPAY', 'WIRE'],
    example: 'STRIPE',
  })
  @IsOptional()
  @IsString()
  channel?: string;

  /** 订单号（幂等性检查） */
  @ApiPropertyOptional({
    description: '业务订单号（幂等性键，6-64 位字母数字下划线）',
    example: 'PAY-20260618-ABC123',
    minLength: 6,
    maxLength: 64,
    pattern: '^[A-Za-z0-9_-]{6,64}$',
  })
  @IsOptional()
  @IsString()
  @MinLength(6)
  @MaxLength(64)
  @Matches(/^[A-Za-z0-9_-]{6,64}$/)
  orderNo?: string;

  /** 支付描述 */
  @ApiPropertyOptional({
    description: '支付描述/订单标题',
    example: 'WOPC 企业会员订阅',
    minLength: 1,
    maxLength: 255,
  })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  description?: string;

  /** 扩展元数据 */
  @ApiPropertyOptional({ description: '扩展元数据 JSON', example: { planId: 1, months: 12 } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  /** 支付成功回调 URL */
  @ApiPropertyOptional({
    description: '支付成功后跳转 URL（必须为 https）',
    example: 'https://app.wopc.com/payment/success',
    pattern: '^https://[\\w.-]+(?:/\\S*)?$',
    maxLength: 1024,
  })
  @IsOptional()
  @IsUrl({ message: 'returnUrl 格式不正确' })
  @MaxLength(1024)
  returnUrl?: string;

  /** 取消支付 URL */
  @ApiPropertyOptional({
    description: '取消支付后跳转 URL（必须为 https）',
    example: 'https://app.wopc.com/payment/cancel',
    pattern: '^https://[\\w.-]+(?:/\\S*)?$',
    maxLength: 1024,
  })
  @IsOptional()
  @IsUrl({ message: 'cancelUrl 格式不正确' })
  @MaxLength(1024)
  cancelUrl?: string;

  /** 客户信息 */
  @ApiPropertyOptional({
    description: '客户信息',
    example: { email: 'user@example.com', name: '张三', phone: '+8613800138000' },
  })
  @IsOptional()
  @Type(() => Object)
  customerInfo?: {
    email?: string;
    name?: string;
    phone?: string;
    ip?: string;
    countryCode?: string;
  };
}
