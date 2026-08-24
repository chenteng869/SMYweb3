import { IsNotEmpty, IsNumber, IsString, IsOptional } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreatePaymentOrderDto {
  @ApiProperty({ description: '用户 ID' })
  @IsNotEmpty()
  @IsNumber()
  userId!: number;

  @ApiProperty({ description: '支付金额' })
  @IsNotEmpty()
  @IsNumber()
  amount!: number;

  @ApiPropertyOptional({ description: '货币代码', default: 'USD' })
  @IsOptional()
  @IsString()
  currency?: string;

  @ApiPropertyOptional({ description: '支付方式/渠道', example: 'wallet' })
  @IsOptional()
  @IsString()
  paymentMethod?: string;

  @ApiPropertyOptional({ description: '支付描述' })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: '支付成功后跳转 URL' })
  @IsOptional()
  @IsString()
  returnUrl?: string;
}
