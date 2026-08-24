// @ts-nocheck
/**
 * 聚合支付网关 - PaymentService 单元测试
 * 覆盖: 渠道路由 / 支付创建 / 退款流程 / Webhook 处理 / Mock 模式 / 幂等性
 */

import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { PaymentService } from './payment.service';
import { StrategyFactory } from './strategies/strategy.factory';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import {
  IPaymentProvider,
  PaymentChannel,
  PaymentStatus,
  PaymentResult,
  RefundResult,
  WebhookResult,
} from './interfaces/payment-provider.interface';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RefundDto } from './dto/refund.dto';

// ============================================================
// Mock 策略实现（用于测试）
// ============================================================

const createMockProvider = (channel: PaymentChannel): jest.Mocked<IPaymentProvider> => ({
  channel,
  createPayment: jest.fn(),
  refund: jest.fn(),
  queryStatus: jest.fn(),
  handleWebhook: jest.fn(),
  validateWebhookSignature: jest.fn().mockReturnValue(true),
  getSupportedCurrencies: jest.fn().mockReturnValue(['USD']),
  supportsCurrency: jest.fn().mockReturnValue(true),
  getLogger: jest.fn(),
});

describe('PaymentService', () => {
  let service: PaymentService;
  let strategyFactory: jest.Mocked<StrategyFactory>;
  let prismaService: jest.Mocked<PrismaService>;
  let auditService: jest.Mocked<AuditService>;

  // Mock 策略实例
  let mockStripe: jest.Mocked<IPaymentProvider>;
  let mockUsdt: jest.Mocked<IPaymentProvider>;
  let mockPix: jest.Mocked<IPaymentProvider>;
  let mockGrabPay: jest.Mocked<IPaymentProvider>;
  let mockWire: jest.Mocked<IPaymentProvider>;

  // ============================================================
  // 测试初始化
  // ============================================================

  beforeEach(async () => {
    // 创建各渠道的 mock
    mockStripe = createMockProvider(PaymentChannel.STRIPE);
    mockUsdt = createMockProvider(PaymentChannel.USDT_TRC20);
    mockPix = createMockProvider(PaymentChannel.PIX);
    mockGrabPay = createMockProvider(PaymentChannel.GRABPAY);
    mockWire = createMockProvider(PaymentChannel.WIRE);

    // Mock StrategyFactory
    const mockFactory = {
      getStrategy: jest.fn((channel: PaymentChannel) => {
        switch (channel) {
          case PaymentChannel.STRIPE:
            return mockStripe;
          case PaymentChannel.USDT_TRC20:
            return mockUsdt;
          case PaymentChannel.PIX:
            return mockPix;
          case PaymentChannel.GRABPAY:
            return mockGrabPay;
          case PaymentChannel.WIRE:
            return mockWire;
          default:
            throw new Error(`Unknown channel: ${channel}`);
        }
      }),
      hasStrategy: jest.fn().mockReturnValue(true),
      getRegisteredChannels: jest.fn().mockReturnValue(Object.values(PaymentChannel)),
      getAllStrategies: jest.fn(),
      register: jest.fn(),
      unregister: jest.fn(),
    };
    strategyFactory = mockFactory as unknown as jest.Mocked<StrategyFactory>;

    // Mock PrismaService
    prismaService = {
      paymentTransaction: {
        create: jest.fn(),
        findFirst: jest.fn(),
        findMany: jest.fn(),
        update: jest.fn(),
        count: jest.fn(),
        aggregate: jest.fn(),
      },
      paymentChannel: {
        findFirst: jest.fn(),
        create: jest.fn(),
      },
      $transaction: jest.fn(),
    } as unknown as jest.Mocked<PrismaService>;

    // Mock AuditService
    auditService = {
      log: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<AuditService>;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PaymentService,
        { provide: StrategyFactory, useValue: strategyFactory },
        { provide: PrismaService, useValue: prismaService },
        { provide: AuditService, useValue: auditService },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string) => {
              const defaults = { API_BASE_URL: 'http://localhost:3001', PAYMENT_MODE: 'mock' };
              return (defaults as any)[key];
            }),
          },
        },
      ],
    }).compile();

    service = module.get<PaymentService>(PaymentService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  // ============================================================
  // 测试: 渠道路由算法
  // ============================================================

  describe('routeStrategy - 策略路由', () => {
    it('USDT 货币应路由到 USDT_TRC20 渠道', () => {
      const result = service.routeStrategy(100, 'USDT');
      expect(result).toBe(PaymentChannel.USDT_TRC20);
    });

    it('巴西地区(BR)应路由到 Pix 渠道', () => {
      const result = service.routeStrategy(100, 'BRL', 'BR');
      expect(result).toBe(PaymentChannel.PIX);
    });

    it('BRL 货币应路由到 Pix 渠道', () => {
      const result = service.routeStrategy(100, 'BRL');
      expect(result).toBe(PaymentChannel.PIX);
    });

    it('新加坡(SG)应路由到 GrabPay 渠道', () => {
      const result = service.routeStrategy(100, 'SGD', 'SG');
      expect(result).toBe(PaymentChannel.GRABPAY);
    });

    it('SGD/MYR/THB 货币应路由到 GrabPay 渠道', () => {
      expect(service.routeStrategy(100, 'SGD')).toBe(PaymentChannel.GRABPAY);
      expect(service.routeStrategy(100, 'MYR')).toBe(PaymentChannel.GRABPAY);
      expect(service.routeStrategy(100, 'THB')).toBe(PaymentChannel.GRABPAY);
    });

    it('大额支付(>=5000)应路由到 Wire Transfer', () => {
      const result = service.routeStrategy(6000, 'USD');
      expect(result).toBe(PaymentChannel.WIRE);
    });

    it('默认情况应路由到 Stripe', () => {
      const result = service.routeStrategy(99.99, 'USD');
      expect(result).toBe(PaymentChannel.STRIPE);
    });
  });

  // ============================================================
  // 测试: 创建支付
  // ============================================================

  describe('createPayment - 创建支付', () => {
    const baseDto: CreatePaymentDto = {
      userId: 1,
      amount: 99.99,
      currency: 'USD',
      description: 'Test payment',
    };

    it('应成功创建 Stripe 支付', async () => {
      // 准备 mock 数据
      prismaService.paymentChannel.findFirst.mockResolvedValue(null);
      prismaService.paymentChannel.create.mockResolvedValue({ id: 1, name: PaymentChannel.STRIPE });
      prismaService.paymentTransaction.create.mockResolvedValue({
        id: 100,
        reference: 'pi_test_123',
      });

      const expectedResult: PaymentResult = {
        success: true,
        paymentId: 'pi_test_123',
        orderNo: expect.any(String),
        status: PaymentStatus.PENDING,
        amount: 99.99,
        currency: 'USD',
        channel: PaymentChannel.STRIPE,
        redirectUrl: 'https://checkout.stripe.com/pay/test',
      };

      mockStripe.createPayment.mockResolvedValue(expectedResult);

      const result = await service.createPayment(baseDto);

      expect(result.success).toBe(true);
      expect(result.channel).toBe(PaymentChannel.STRIPE);
      expect(mockStripe.createPayment).toHaveBeenCalledTimes(1);
      expect(prismaService.paymentTransaction.create).toHaveBeenCalled();
    });

    it('指定渠道时应使用指定的渠道而非自动路由', async () => {
      const dtoWithChannel = { ...baseDto, channel: 'USDT_TRC20' as const, currency: 'USDT' };

      prismaService.paymentChannel.findFirst.mockResolvedValue(null);
      prismaService.paymentChannel.create.mockResolvedValue({
        id: 2,
        name: PaymentChannel.USDT_TRC20,
      });
      prismaService.paymentTransaction.create.mockResolvedValue({ id: 101, ref: 'TAddress123' });

      mockUsdt.createPayment.mockResolvedValue({
        success: true,
        paymentId: 'TAddress123',
        orderNo: expect.any(String),
        status: PaymentStatus.PENDING,
        amount: 99.99,
        currency: 'USDT',
        channel: PaymentChannel.USDT_TRC20,
        qrCodeContent: 'TAddress123',
      });

      const result = await service.createPayment(dtoWithChannel);

      expect(result.channel).toBe(PaymentChannel.USDT_TRC20);
      expect(mockUsdt.createPayment).toHaveBeenCalled();
      expect(mockStripe.createPayment).not.toHaveBeenCalled();
    });

    it('适配器异常时应返回失败结果并更新DB状态为failed', async () => {
      prismaService.paymentChannel.findFirst.mockResolvedValue(null);
      prismaService.paymentChannel.create.mockResolvedValue({ id: 1, name: PaymentChannel.STRIPE });
      prismaService.paymentTransaction.create.mockResolvedValue({ id: 100, reference: '' });

      mockStripe.createPayment.mockRejectedValue(new Error('Stripe API Error'));
      prismaService.paymentTransaction.update.mockResolvedValue({});

      const result = await service.createPayment(baseDto);

      expect(result.success).toBe(false);
      expect(result.status).toBe(PaymentStatus.FAILED);
      expect(prismaService.paymentTransaction.update).toHaveBeenCalledWith(
        expect.objectContaining({ data: expect.objectContaining({ status: 'failed' }) })
      );
    });
  });

  // ============================================================
  // 测试: 退款流程
  // ============================================================

  describe('refundPayment - 退款', () => {
    it('成功退款已完成支付的订单', async () => {
      const refundDto: RefundDto = { paymentId: 'pi_completed_123', reason: '客户申请' };

      prismaService.paymentTransaction.findFirst.mockResolvedValue({
        id: 200,
        reference: 'pi_completed_123',
        channelId: 1,
        channelName: 'STRIPE',
        userId: 1,
        type: 'incoming',
        amount: 99.99,
        currency: 'USD',
        status: 'completed',
        fee: 2.99,
        netAmount: 97,
      });

      const refundResult: RefundResult = {
        success: true,
        paymentId: 'pi_completed_123',
        refundId: 're_test_456',
        amount: 99.99,
        currency: 'USD',
        status: 'succeeded',
        reason: '客户申请',
      };

      mockStripe.refund.mockResolvedValue(refundResult);
      prismaService.$transaction.mockImplementation(async (fn) => fn([{}, {}]));

      const result = await service.refundPayment(refundDto);

      expect(result.success).toBe(true);
      expect(result.refundId).toBe('re_test_456');
      expect(mockStripe.refund).toHaveBeenCalledWith('pi_completed_123', undefined, '客户申请');
      expect(prismaService.$transaction).toHaveBeenCalled();
    });

    it('非 completed 状态不允许退款', async () => {
      const refundDto: RefundDto = { paymentId: 'pi_pending_123' };

      prismaService.paymentTransaction.findFirst.mockResolvedValue({
        id: 201,
        reference: 'pi_pending_123',
        status: 'pending',
        amount: 50,
        currency: 'USD',
      });

      const result = await service.refundPayment(refundDto);

      expect(result.success).toBe(false);
      expect(result.errorMessage).toContain('不允许退款');
    });

    it('退款金额超过原金额时应拒绝', async () => {
      const refundDto: RefundDto = { paymentId: 'pi_completed_123', amount: 999 };

      prismaService.paymentTransaction.findFirst.mockResolvedValue({
        id: 202,
        reference: 'pi_completed_123',
        status: 'completed',
        amount: 99.99,
        currency: 'USD',
      });

      const result = await service.refundPayment(refundDto);

      expect(result.success).toBe(false);
      expect(result.errorMessage).toContain('不能超过原支付金额');
    });

    it('原支付记录不存在时返回错误', async () => {
      const refundDto: RefundDto = { paymentId: 'nonexistent' };

      prismaService.paymentTransaction.findFirst.mockResolvedValue(null);

      const result = await service.refundPayment(refundDto);

      expect(result.success).toBe(false);
      expect(result.errorMessage).toContain('不存在');
    });
  });

  // ============================================================
  // 测试: Webhook 处理
  // ============================================================

  describe('handleWebhook - Webhook 回调处理', () => {
    it('成功处理 Stripe webhook 并更新数据库', async () => {
      const payload = { type: 'payment_intent.succeeded', data: { object: { id: 'pi_123' } } };
      const expectedResult: WebhookResult = {
        success: true,
        eventType: 'payment_intent.succeeded',
        paymentId: 'pi_123',
        status: PaymentStatus.COMPLETED,
      };

      mockStripe.handleWebhook.mockResolvedValue(expectedResult);
      prismaService.paymentTransaction.findFirst.mockResolvedValue({
        id: 300,
        reference: 'pi_123',
      });
      prismaService.paymentTransaction.update.mockResolvedValue({});

      const result = await service.handleWebhook(PaymentChannel.STRIPE, payload, 'sig_xxx');

      expect(result.success).toBe(true);
      expect(result.status).toBe(PaymentStatus.COMPLETED);
      expect(mockStripe.handleWebhook).toHaveBeenCalledWith(payload, 'sig_xxx');
    });

    it('webhook 无 paymentId 时不应尝试更新数据库', async () => {
      const payload = { type: 'unknown.event' };
      const result: WebhookResult = {
        success: true,
        eventType: 'unknown.event',
        paymentId: '',
        status: PaymentStatus.PROCESSING,
      };

      mockStripe.handleWebhook.mockResolvedValue(result);

      const response = await service.handleWebhook(PaymentChannel.STRIPE, payload);

      expect(response.success).toBe(true);
      expect(prismaService.paymentTransaction.findFirst).not.toHaveBeenCalled();
    });

    it('策略处理器异常时应返回错误结果且 shouldRetry=true', async () => {
      mockStripe.handleWebhook.mockRejectedValue(new Error('Handler error'));

      const result = await service.handleWebhook(PaymentChannel.STRIPE, {});

      expect(result.success).toBe(false);
      expect(result.shouldRetry).toBe(true);
    });
  });

  // ============================================================
  // 测试: 查询 & 统计
  // ============================================================

  describe('queryPayment - 查询支付状态', () => {
    it('存在记录时应返回支付信息', async () => {
      prismaService.paymentTransaction.findFirst.mockResolvedValue({
        id: 400,
        reference: 'pi_query_123',
        channelName: 'STRIPE',
        status: 'completed',
        amount: 199.99,
        currency: 'USD',
        user: { id: 1, name: 'Test User', email: 'test@test.com' },
        channel: { id: 1, name: 'STRIPE' },
      });

      mockStripe.queryStatus.mockResolvedValue(PaymentStatus.COMPLETED);

      const result = await service.queryPayment('pi_query_123');

      expect(result).not.toBeNull();
      expect(result?.success).toBe(true);
      expect(result?.status).toBe(PaymentStatus.COMPLETED);
    });

    it('不存在记录时应返回 null', async () => {
      prismaService.paymentTransaction.findFirst.mockResolvedValue(null);

      const result = await service.queryPayment('nonexistent');

      expect(result).toBeNull();
    });
  });

  // ============================================================
  // 测试: Mock 模式验证
  // ============================================================

  describe('Mock 模式集成测试', () => {
    it('所有策略在 mock 模式下应返回成功的模拟数据', async () => {
      // 设置 PAYMENT_MODE=mock
      const originalMode = process.env.PAYMENT_MODE;
      process.env.PAYMENT_MODE = 'mock';

      // 为每个渠道设置 mock 返回值
      const mockSuccessResult: PaymentResult = {
        success: true,
        paymentId: 'mock_id',
        orderNo: '',
        status: PaymentStatus.COMPLETED,
        amount: 100,
        currency: 'USD',
        channel: PaymentChannel.STRIPE,
      };

      mockStripe.createPayment.mockResolvedValue(mockSuccessResult);
      mockUsdt.createPayment.mockResolvedValue({
        ...mockSuccessResult,
        channel: PaymentChannel.USDT_TRC20,
        currency: 'USDT',
      });
      mockPix.createPayment.mockResolvedValue({
        ...mockSuccessResult,
        channel: PaymentChannel.PIX,
        currency: 'BRL',
      });
      mockGrabPay.createPayment.mockResolvedValue({
        ...mockSuccessResult,
        channel: PaymentChannel.GRABPAY,
        currency: 'SGD',
      });
      mockWire.createPayment.mockResolvedValue({
        ...mockSuccessResult,
        channel: PaymentChannel.WIRE,
        currency: 'USD',
      });

      prismaService.paymentChannel.findFirst.mockResolvedValue(null);
      prismaService.paymentChannel.create.mockResolvedValue({ id: 1, name: PaymentChannel.STRIPE });
      prismaService.paymentTransaction.create.mockResolvedValue({ id: 999, reference: 'mock_ref' });

      // 测试每个渠道
      for (const [channel, adapter] of [
        [PaymentChannel.STRIPE, mockStripe],
        [PaymentChannel.USDT_TRC20, mockUsdt],
        [PaymentChannel.PIX, mockPix],
        [PaymentChannel.GRABPAY, mockGrabPay],
        [PaymentChannel.WIRE, mockWire] as [PaymentChannel, jest.Mocked<IPaymentProvider>],
      ]) {
        const dto: CreatePaymentDto = {
          userId: 1,
          amount: 100,
          currency: 'USD',
          channel,
        };

        const result = await service.createPayment(dto);
        expect(result.success).toBe(true);
        expect(adapter.createPayment).toHaveBeenCalled();
      }

      // 恢复环境变量
      process.env.PAYMENT_MODE = originalMode;
    });
  });

  // ============================================================
  // 测试: 幂等性保证
  // ============================================================

  describe('幂等性保证', () => {
    it('相同 orderNo 的重复请求应被拦截', async () => {
      const dto: CreatePaymentDto = {
        userId: 1,
        amount: 50,
        currency: 'USD',
        orderNo: 'ORDER-DUP-TEST-001',
      };

      // 第一次请求正常创建
      prismaService.paymentChannel.findFirst.mockResolvedValue(null);
      prismaService.paymentChannel.create.mockResolvedValue({ id: 1, name: PaymentChannel.STRIPE });
      prismaService.paymentTransaction.create.mockResolvedValue({
        id: 500,
        reference: 'pi_dup_001',
      });

      mockStripe.createPayment.mockResolvedValue({
        success: true,
        paymentId: 'pi_dup_001',
        orderNo: 'ORDER-DUP-TEST-001',
        status: PaymentStatus.PENDING,
        amount: 50,
        currency: 'USD',
        channel: PaymentChannel.STRIPE,
      });

      const firstResult = await service.createPayment(dto);
      expect(firstResult.success).toBe(true);

      // 第二次请求（相同 orderNo）应被拦截
      const secondResult = await service.createPayment(dto);
      expect(secondResult.success).toBe(true); // 幂等请求仍返回成功
      expect(secondResult.errorCode).toBe('DUPLICATE_REQUEST');
      expect(mockStripe.createPayment).toHaveBeenCalledTimes(1); // 只调用一次
    });
  });
});
