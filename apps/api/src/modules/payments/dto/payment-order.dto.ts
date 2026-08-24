import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

/**
 * PaymentOrderDto — 对应 Prisma PaymentOrder 模型的返回类型
 * 实际使用中直接返回 Prisma 生成的类型，此处作为类型标注
 */
export class PaymentOrderDto {
  @ApiProperty() id!: string;
  @ApiProperty() orderNo!: string;
  @ApiProperty() userId!: number | null;
  @ApiProperty() amount!: string;
  @ApiProperty() currency!: string;
  @ApiProperty() status!: string;
  @ApiPropertyOptional() provider!: string | null;
  @ApiPropertyOptional() providerOrderId!: string | null;
  @ApiProperty() paidAmount!: string;
  @ApiProperty() refundedAmount!: string;
  @ApiPropertyOptional() metadata!: string | null;
  @ApiPropertyOptional() expiresAt!: Date | null;
  @ApiPropertyOptional() paidAt!: Date | null;
  @ApiPropertyOptional() refundedAt!: Date | null;
  @ApiProperty() createdAt!: Date;
  @ApiProperty() updatedAt!: Date;
}
