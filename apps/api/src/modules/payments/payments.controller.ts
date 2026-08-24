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
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';
import { AuditService } from '../../common/audit.service';

@ApiTags('💳 支付管理')
@Controller('payments')
export class PaymentsController {
  constructor(
    private svc: PaymentsService,
    private audit: AuditService
  ) {}

  // Channels
  @Get('channels/list')
  @ApiOperation({ summary: '支付渠道列表' })
  channels() {
    return this.svc.channels();
  }

  @Get('channels/:id')
  @ApiOperation({ summary: '支付渠道详情' })
  channelDetail(@Param('id', ParseIntPipe) id: number) {
    return this.svc.channelDetail(id);
  }

  @Post('channels')
  @ApiOperation({ summary: '创建支付渠道' })
  async createChannel(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.createChannel(body);
    await this.audit.log(req, userId, 'create_channel', 'payments', String(r.id), body);
    return r;
  }

  @Put('channels/:id')
  @ApiOperation({ summary: '更新支付渠道' })
  async updateChannel(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.updateChannel(id, body);
    await this.audit.log(req, userId, 'update_channel', 'payments', String(id), body);
    return r;
  }

  @Delete('channels/:id')
  @ApiOperation({ summary: '删除支付渠道' })
  async deleteChannel(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.deleteChannel(id);
    await this.audit.log(req, userId, 'delete_channel', 'payments', String(id));
    return r;
  }

  // Transactions
  @Get('transactions')
  @ApiOperation({ summary: '交易流水列表' })
  listTxns(@Query() q: any) {
    return this.svc.listTransactions(q);
  }

  @Post('transactions')
  @ApiOperation({ summary: '创建交易' })
  async createTxn(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.createTransaction(body);
    await this.audit.log(req, userId, 'create_transaction', 'payments', String(r.id), body);
    return r;
  }

  @Put('transactions/:id')
  @ApiOperation({ summary: '更新交易状态' })
  async updateTxn(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.updateTransaction(id, body);
    await this.audit.log(req, userId, 'update_transaction', 'payments', String(id), body);
    return r;
  }

  // Exchange Rates
  @Get('rates')
  @ApiOperation({ summary: '汇率列表' })
  rates() {
    return this.svc.rates();
  }

  @Post('rates')
  @ApiOperation({ summary: '新增/更新汇率' })
  async createRate(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.createRate(body);
    await this.audit.log(req, userId, 'create_rate', 'payments', String(r.id), body);
    return r;
  }

  @Put('rates/:id')
  @ApiOperation({ summary: '更新汇率' })
  async updateRate(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: { rate: number },
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.updateRate(id, body.rate);
    await this.audit.log(req, userId, 'update_rate', 'payments', String(id), body);
    return r;
  }

  @Get('stats')
  @ApiOperation({ summary: '支付统计' })
  stats() {
    return this.svc.stats();
  }

  // Wallet & Balance
  @Get('wallet/balances')
  @ApiOperation({ summary: '多币种钱包余额（h5-app）' })
  walletBalances(@CurrentUser() user: any) {
    return this.svc.walletBalances(user.id);
  }

  @Get('wallet/summary')
  @ApiOperation({ summary: '钱包余额概览' })
  async walletSummary(@CurrentUser() user?: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;

    try {
      return await this.svc.walletSummary(userId);
    } catch (error) {
      // 如果是无效 userId 错误，返回友好的 400 响应
      if (error instanceof Error && error.message.includes('用户ID')) {
        throw new BadRequestException({
          code: 400,
          message: '无效的用户ID',
        });
      }
      // 其他错误继续抛出
      throw error;
    }
  }

  // Withdrawal
  @Post('withdraw')
  @ApiOperation({ summary: '发起提现' })
  async withdraw(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.withdraw(body, userId);
    await this.audit.log(
      req,
      userId,
      'withdraw',
      'payments',
      String(r.reference || r.id || ''),
      body
    );
    return r;
  }

  // Deposit / Recharge (creates a payment order via gateway)
  @Post('deposit')
  @ApiOperation({ summary: '创建充值订单' })
  async deposit(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.deposit(body, userId);
    await this.audit.log(
      req,
      userId,
      'deposit',
      'payments',
      String((r as any).paymentRecordId || (r as any).orderNo || ''),
      body
    );
    return r;
  }

  // Channels alias for frontend compatibility
  @Get('channels')
  @ApiOperation({ summary: '支付渠道列表（兼容）' })
  channelsAlias() {
    return this.svc.channels();
  }

  // ===== Reconciliation 对账 =====
  @Get('reconciliation')
  @ApiOperation({ summary: '对账任务列表' })
  reconciliation() {
    return this.svc.reconciliation();
  }

  @Post('reconciliation/run')
  @ApiOperation({ summary: '触发对账任务' })
  async runReconciliation(@Req() req: any, @CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.svc.runReconciliation();
    await this.audit.log(
      req,
      userId,
      'run_reconciliation',
      'payments',
      r.success ? 'started' : r.code,
      { success: r.success }
    );
    return r;
  }
}
