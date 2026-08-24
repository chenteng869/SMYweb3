import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ServicesCatalogService } from './services-catalog.service';
import { PaymentsService } from '../payments/payments.service';
import { OrdersService } from '../orders/orders.service';
import { JwtAuthGuard, CurrentUser } from '../../common/guards/jwt-auth.guard';

/**
 * h5-app 服务页：套餐/材料清单/FAQ/银行开户模式/合作银行走新增的 ServiceCatalogItem 目录，
 * 支付渠道/交易记录/下单直接复用已有的 payments / orders 模块，不重复造轮子。
 */
@ApiTags('🛎️ 服务页')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('services')
export class ServicesCatalogController {
  constructor(
    private svc: ServicesCatalogService,
    private payments: PaymentsService,
    private orders: OrdersService
  ) {}

  @Get('packages')
  @ApiOperation({ summary: '服务套餐目录' })
  packages() {
    return this.svc.packages();
  }

  @Get('documents')
  @ApiOperation({ summary: '所需材料清单' })
  documents() {
    return this.svc.documents();
  }

  @Get('faqs')
  @ApiOperation({ summary: '常见问题' })
  faqs() {
    return this.svc.faqs();
  }

  @Get('payment-channels')
  @ApiOperation({ summary: '支付渠道（复用 payments 模块）' })
  paymentChannels() {
    return this.payments.channels();
  }

  @Get('transactions')
  @ApiOperation({ summary: '我的交易记录（复用 payments 模块）' })
  transactions(@Query() q: any, @CurrentUser() user: any) {
    return this.payments.listTransactions({ ...q, userId: user.id });
  }

  @Get('bank-modes')
  @ApiOperation({ summary: '银行开户模式' })
  bankModes() {
    return this.svc.bankModes();
  }

  @Get('partner-banks')
  @ApiOperation({ summary: '合作银行' })
  partnerBanks() {
    return this.svc.partnerBanks();
  }

  @Post('orders')
  @ApiOperation({ summary: '提交服务订单（复用 orders 模块）' })
  submitOrder(@Body() body: any, @CurrentUser() user: any) {
    return this.orders.create({ ...body, userId: user.id });
  }
}
