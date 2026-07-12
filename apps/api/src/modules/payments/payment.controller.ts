/**
 * 聚合支付网关控制器
 * 提供 RESTful API 端点供前端/客户端调用
 *
 * 路由:
 * POST   /api/payments/create          - 创建支付
 * GET    /api/payments/:id              - 查询支付状态
 * POST   /api/payments/:id/refund       - 退款
 * POST   /api/payments/webhook/stripe   - Stripe 回调
 * POST   /api/payments/webhook/usdt     - USDT TRC20 回调
 * POST   /api/payments/webhook/pix      - Pix 回调
 * POST   /api/payments/webhook/grabpay  - GrabPay 回调
 * GET    /api/payments/list             - 支付列表
 * GET    /api/payments/stats            - 统计数据
 * POST   /api/payments/verify-webhook   - Webhook 签名验证（调试用）
 */

import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { Request } from 'express';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PaymentService } from './payment.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RefundDto } from './dto/refund.dto';
import { QueryPaymentDto } from './dto/query-payment.dto';
import { WebhookDto } from './dto/webhook.dto';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';
import { AuditService } from '../../common/audit.service';
import { PaymentChannel, PaymentStatus } from './interfaces/payment-provider.interface';

@ApiTags('💳 聚合支付网关')
@ApiBearerAuth()
@Controller('payment-gateway')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly auditService: AuditService
  ) {}

  // ============================================================
  // 支付操作
  // ============================================================

  /**
   * 创建统一支付订单
   */
  @Post('create')
  @ApiOperation({ summary: '创建支付', description: '创建聚合支付订单，自动路由到最优渠道' })
  @ApiResponse({ status: 201, description: '支付创建成功' })
  @ApiResponse({ status: 400, description: '参数错误' })
  async createPayment(@Body() dto: CreatePaymentDto, @Req() req: any, @CurrentUser() user: any) {
    const result = await this.paymentService.createPayment(dto);
    // 审计日志
    await this.auditService.log(
      req,
      user?.id || dto.userId,
      'payment.create',
      'payment_gateway',
      result.paymentId || 'unknown',
      { channel: result.channel, amount: result.amount, currency: result.currency }
    );
    return result;
  }

  /**
   * 查询支付状态
   */
  @Get(':id')
  @ApiOperation({ summary: '查询支付状态', description: '通过 paymentId 查询支付最新状态' })
  async queryPayment(@Param('id') id: string) {
    // 验证 id 参数，防止无效值（如 "wallet"）进入查询
    if (!id || id === 'wallet' || id === 'summary' || id === 'list' || id === 'stats') {
      throw new BadRequestException({
        code: 400,
        message: '无效的支付ID，请提供有效的支付订单ID',
      });
    }

    try {
      return await this.paymentService.queryPayment(id);
    } catch (error) {
      // 如果是已知的业务错误，抛出 BadRequestException
      if (error instanceof Error && error.message.includes('无效')) {
        throw new BadRequestException({
          code: 400,
          message: error.message,
        });
      }
      // 其他错误继续抛出，由全局异常过滤器处理
      throw error;
    }
  }

  /**
   * 发起退款
   */
  @Post(':id/refund')
  @ApiOperation({ summary: '发起退款', description: '对已完成的支付发起退款' })
  async refundPayment(
    @Param('id') id: string,
    @Body() refundDto: RefundDto,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    // URL 中的 :id 优先作为 paymentId，body 中的可覆盖
    const finalRefundDto = { ...refundDto, paymentId: refundDto.paymentId || id };
    const result = await this.paymentService.refundPayment(finalRefundDto);

    await this.auditService.log(req, user?.id, 'payment.refund', 'payment_gateway', id, {
      reason: refundDto.reason,
      amount: refundDto.amount,
    });

    return result;
  }

  // ============================================================
  // Webhook 回调端点（无需认证）
  // ============================================================

  /**
   * Stripe Webhook 回调
   */
  @Post('webhook/stripe')
  @ApiOperation({ summary: 'Stripe Webhook 回调' })
  async stripeWebhook(@Req() req: any) {
    const headers = { 'stripe-signature': (req.headers['stripe-signature'] as string) || '' };
    let payload: unknown;

    try {
      payload = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    } catch {
      payload = (req.rawBody || req.body).toString();
    }

    return await this.paymentService.handleWebhook({
      headers,
      body: payload,
      provider: 'stripe',
      idempotencyKey: (req.headers['idempotency-key'] as string) || undefined,
    });
  }

  /**
   * USDT TRC20 Webhook 回调
   */
  @Post('webhook/usdt')
  @ApiOperation({ summary: 'USDT TRC20 Webhook 回调' })
  async usdtWebhook(@Req() req: any) {
    const headers = { 'x-signature': (req.headers['x-signature'] as string) || '' };
    const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    return await this.paymentService.handleWebhook({
      headers,
      body: payload,
      provider: 'usdt',
    });
  }

  /**
   * Pix Webhook 回调
   */
  @Post('webhook/pix')
  @ApiOperation({ summary: 'Pix Webhook 回调' })
  async pixWebhook(@Req() req: any) {
    const headers = {
      'x-asaas-access-token': (req.headers['x-asaas-access-token'] as string) || '',
    };
    const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    return await this.paymentService.handleWebhook({
      headers,
      body: payload,
      provider: 'pix',
    });
  }

  /**
   * GrabPay Webhook 回调
   */
  @Post('webhook/grabpay')
  @ApiOperation({ summary: 'GrabPay Webhook 回调' })
  async grabpayWebhook(@Req() req: any) {
    const headers = { 'x-grabpay-signature': (req.headers['x-grabpay-signature'] as string) || '' };
    const payload = typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    return await this.paymentService.handleWebhook({
      headers,
      body: payload,
      provider: 'grabpay',
    });
  }

  // ============================================================
  // 查询 & 统计
  // ============================================================

  /**
   * 用户支付列表
   */
  @Get('list')
  @ApiOperation({ summary: '支付列表', description: '分页查询用户的支付记录' })
  async getPaymentList(@Query() query: QueryPaymentDto, @CurrentUser() user?: any) {
    return await this.paymentService.getPaymentList(query, user?.id);
  }

  /**
   * 支付统计数据
   */
  @Get('stats')
  @ApiOperation({ summary: '支付统计', description: '获取支付统计数据概览' })
  async getStats(
    @Query('userId') userId?: number,
    @Query('dateFrom') dateFrom?: string,
    @Query('dateTo') dateTo?: string
  ) {
    return await this.paymentService.getPaymentStats(userId, dateFrom, dateTo);
  }

  /**
   * Webhook 签名验证（调试用）
   */
  @Post('verify-webhook')
  @ApiOperation({
    summary: '验证 Webhook 签名',
    description: '用于调试时验证 webhook 签名是否正确，生产环境建议关闭此接口',
  })
  async verifyWebhook(@Body() dto: WebhookDto) {
    const channel = (dto.channel as PaymentChannel) || PaymentChannel.STRIPE;
    const providerName = channel.toLowerCase().replace('_trc20', '');
    let body: unknown = dto.payload;
    if (typeof dto.payload === 'string') {
      try {
        body = JSON.parse(dto.payload);
      } catch {
        body = dto.payload;
      }
    }

    // 调试端点只拿到一个裸签名字符串，不知道调用方用的是哪个 header 名，
    // 干脆把已知的几个签名 header 名都塞上同一个值——目标 Provider 只会读它认识的那一个。
    const headers: Record<string, string> = dto.signature
      ? {
          'stripe-signature': dto.signature,
          'x-signature': dto.signature,
          'x-asaas-access-token': dto.signature,
          'x-grabpay-signature': dto.signature,
        }
      : {};

    try {
      const valid = this.paymentService.verifyWebhookSignature(providerName, headers, body);
      return { valid, channel, timestamp: new Date().toISOString() };
    } catch (error) {
      return {
        valid: false,
        channel,
        error: error instanceof Error ? error.message : String(error),
        timestamp: new Date().toISOString(),
      };
    }
  }

  // ============================================================
  // 兼容旧接口（保留原有功能）
  // ============================================================

  /** 获取所有可用支付渠道信息 */
  @Get('channels/available')
  @ApiOperation({ summary: '可用支付渠道', description: '获取当前系统支持的所有支付渠道及其状态' })
  async getAvailableChannels() {
    const channels = Object.values(PaymentChannel).map((ch) => ({
      code: ch,
      name: ch.replace(/_/g, ' '),
      isActive: true, // TODO: 从 DB 动态读取
    }));
    return { channels };
  }
}
