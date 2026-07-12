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
  @ApiProperty({ description: '用户 ID', example: 1 })
  @IsNotEmpty({ message: '用户 ID 不能为空' })
  @Type(() => Number)
  @IsNumber({}, { message: '用户 ID 必须为数字' })
  userId!: number;

  /** 支付金额 */
  @ApiProperty({ description: '支付金额', example: 99.99, minimum: 0.01 })
  @IsNotEmpty({ message: '支付金额不能为空' })
  @IsNumber({}, { message: '金额必须为数字' })
  @Min(0.01, { message: '金额必须大于 0.01' })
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

  /** 识单号（可选，用用并等性检查） */
  @ApiPropertyOptional({ description: '识单号', example: 'PAY-20260618-ABC123' })
  @IsOptional()
  @IsString()
  orderNo?: string;

  /** 支付描述 */
  @ApiPropertyOptional({ description: '支付描述/订单标题', example: 'WOPC 企业会员订阅' })
  @IsOptional()
  @IsString()
  description?: string;

  /** 扩展元数据 */
  @ApiPropertyOptional({ description: '扩展元数据 JSON', example: { planId: 1, months: 12 } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  /** 支付成功回调 URL */
  @ApiPropertyOptional({
    description: '支付成功后跳转 URL',
    example: 'https://app.wopc.com/payment/success',
  })
  @IsOptional()
  @IsUrl({ message: 'returnUrl 格式不正确' })
  returnUrl?: string;

  /** 取消支付 URL */
  @ApiPropertyOptional({
    description: '取消支付后跳转 URL',
    example: 'https://app.wopc.com/payment/cancel',
  })
  @IsOptional()
  @IsUrl({ message: 'cancelUrl 格式不正确' })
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
