import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { OrdersService } from './orders.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';
import { AuditService } from '../../common/audit.service';

@ApiTags('📋 订单/工单')
@Controller('orders')
export class OrdersController {
  constructor(
    private svc: OrdersService,
    private audit: AuditService
  ) {}

  @Get('list')
  @ApiOperation({ summary: '工单列表' })
  list(@Query() q: any) {
    return this.svc.list(q);
  }

  @Get('my-orders')
  @ApiOperation({ summary: '我的订单列表', description: '当前用户的订单（分页+筛选）' })
  async myOrders(@Query() q: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    return this.svc.userOrders(userId, q);
  }

  @Get('stats')
  @ApiOperation({ summary: '工单统计' })
  stats() {
    return this.svc.stats();
  }

  @Get(':id/timeline')
  @ApiOperation({ summary: '订单操作时间线', description: '查看订单的完整操作历史和状态变更记录' })
  async timeline(@Param('id', ParseIntPipe) id: number) {
    return this.svc.orderTimeline(id);
  }

  @Get(':id')
  @ApiOperation({ summary: '工单详情' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.svc.detail(id);
  }

  @Post()
  @ApiOperation({ summary: '创建工单' })
  async create(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.create(body);
    await this.audit.log(req, userId, 'create_order', 'orders', String(r.id), body);
    return r;
  }

  @Post('create-order')
  @ApiOperation({ summary: '创建订单（增强版）', description: '自动生成订单号 ORD+时间戳+随机4位' })
  async createOrder(@Body() body: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    return this.svc.createOrder(userId, body);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新工单' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.update(id, body);
    await this.audit.log(req, userId, 'update_order', 'orders', String(id), body);
    return r;
  }

  @Put(':id/status')
  @ApiOperation({ summary: '更新工单状态' })
  async updateStatus(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { status: string; progress?: number; notes?: string },
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.updateStatus(id, body.status, body.progress, body.notes);
    await this.audit.log(req, userId, 'update_order_status', 'orders', String(id), body);
    return r;
  }

  // ========== 新增订单操作路由 ==========

  @Post(':id/pay')
  @ApiOperation({ summary: '支付订单', description: '标记订单为已支付状态' })
  async payOrder(@Param('id', ParseIntPipe) id: number, @Body() body?: { paymentMethod?: string }) {
    return this.svc.payOrder(id, body);
  }

  @Post(':id/ship')
  @ApiOperation({ summary: '发货', description: '填写物流单号和快递公司信息' })
  async shipOrder(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { trackingNo: string; carrier: string; notes?: string }
  ) {
    return this.svc.shipOrder(id, body);
  }

  @Post(':id/refund-request')
  @ApiOperation({ summary: '申请退款', description: '对已完成的订单发起退款申请' })
  async requestRefund(@Param('id', ParseIntPipe) id: number, @Body() body: { reason: string }) {
    return this.svc.requestRefund(id, body.reason);
  }

  @Post(':id/process-refund')
  @ApiOperation({ summary: '处理退款', description: '批准或拒绝退款申请' })
  async processRefund(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { approve: boolean; amount?: number }
  ) {
    return this.svc.processRefund(id, body.approve, body.amount);
  }

  @Post(':id/cancel')
  @ApiOperation({ summary: '取消订单', description: '取消未完成的订单' })
  async cancelOrder(@Param('id', ParseIntPipe) id: number, @Body() body?: { reason?: string }) {
    return this.svc.cancelOrder(id, body?.reason);
  }

  @Put(':id/progress')
  @ApiOperation({ summary: '更新进度', description: '更新订单完成进度 (0-100)' })
  async updateProgress(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { progress: number; notes?: string }
  ) {
    return this.svc.updateProgress(id, body.progress, body.notes);
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除工单' })
  async delete(@Param('id', ParseIntPipe) id: number, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.delete(id);
    await this.audit.log(req, userId, 'delete_order', 'orders', String(id));
    return r;
  }
}
