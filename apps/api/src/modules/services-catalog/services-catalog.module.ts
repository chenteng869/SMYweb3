import { Module } from '@nestjs/common';
import { ServicesCatalogController } from './services-catalog.controller';
import { ServicesCatalogService } from './services-catalog.service';
import { PaymentsService } from '../payments/payments.service';
import { OrdersService } from '../orders/orders.service';
import { PrismaService } from '../../common/prisma.service';

@Module({
  controllers: [ServicesCatalogController],
  providers: [ServicesCatalogService, PaymentsService, OrdersService, PrismaService],
})
export class ServicesCatalogModule {}
