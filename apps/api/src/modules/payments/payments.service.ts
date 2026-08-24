import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { PaymentChannel } from './interfaces/payment-provider.interface';

@Injectable()
export class PaymentsService {
  constructor(private prisma: PrismaService) {}

  // ===== Channels =====
  async channels() {
    return this.prisma.paymentChannel.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async channelDetail(id: number) {
    return this.prisma.paymentChannel.findUnique({ where: { id } });
  }

  async createChannel(data: any) {
    return this.prisma.paymentChannel.create({ data });
  }

  async updateChannel(id: number, data: any) {
    return this.prisma.paymentChannel.update({ where: { id }, data });
  }

  async deleteChannel(id: number) {
    return this.prisma.paymentChannel.delete({ where: { id } });
  }

  // ===== Transactions =====
  async listTransactions(query: any) {
    const { page = 1, pageSize = 20, status, type, channelId, search } = query;
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (channelId) where.channelId = Number(channelId);
    if (search) {
      where.OR = [
        { reference: { contains: search } },
        { counterparty: { contains: search } },
        { description: { contains: search } },
      ];
    }
    const [data, total] = await Promise.all([
      this.prisma.paymentTransaction.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { channel: true, user: true },
      }),
      this.prisma.paymentTransaction.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async createTransaction(data: any) {
    const ref =
      data.reference || `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    return this.prisma.paymentTransaction.create({
      data: { ...data, reference: ref, netAmount: data.amount - (data.fee || 0) },
    });
  }

  async updateTransaction(id: number, data: any) {
    return this.prisma.paymentTransaction.update({ where: { id }, data });
  }

  // ===== Exchange Rates =====
  async rates() {
    return this.prisma.exchangeRate.findMany({ orderBy: [{ from: 'asc' }, { to: 'asc' }] });
  }

  async updateRate(id: number, rate: number) {
    return this.prisma.exchangeRate.update({
      where: { id },
      data: { rate, timestamp: new Date() },
    });
  }

  async createRate(data: any) {
    return this.prisma.exchangeRate.upsert({
      where: { from_to: { from: data.from, to: data.to } },
      update: { rate: data.rate, timestamp: new Date() },
      create: { ...data, change24h: 0, source: 'manual' },
    });
  }

  // ===== Stats =====
  async stats() {
    const [channelCount, txCount, totalIncoming, totalOutgoing, totalRevenue] = await Promise.all([
      this.prisma.paymentChannel.count({ where: { isActive: true } }),
      this.prisma.paymentTransaction.count(),
      this.prisma.paymentTransaction.aggregate({
        where: { type: 'incoming', status: 'completed' },
        _sum: { amount: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: { type: 'outgoing', status: 'completed' },
        _sum: { amount: true },
      }),
      this.prisma.paymentTransaction.aggregate({
        where: { type: 'incoming', status: 'completed' },
        _sum: { fee: true },
      }),
    ]);
    return {
      channelCount,
      txCount,
      totalIncoming: totalIncoming._sum.amount || 0,
      totalOutgoing: totalOutgoing._sum.amount || 0,
      totalRevenue: totalRevenue._sum.fee || 0,
    };
  }

  // ===== Wallet Balances（多币种，之前只有 WalletBalance 表没有开放接口）=====
  async walletBalances(userId: number) {
    const rows = await this.prisma.walletBalance.findMany({ where: { userId } });
    if (rows.length === 0) {
      // 还没发生过任何多币种交易，不写库，先返回一个空的 USD 账户占位
      return [{ currency: 'USD', available: '0', frozen: '0' }];
    }
    return rows;
  }

  // ===== Wallet Summary =====
  async walletSummary(userId?: number) {
    // 验证 userId 有效性，防止 NaN 或 undefined 进入 Prisma 查询
    if (userId !== undefined && userId !== null && !Number.isFinite(userId)) {
      throw new Error('无效的用户ID');
    }

    const baseWhere = Number.isFinite(userId) && userId ? { userId } : {};

    const [allCompleted, available, frozen, todayIncome, txns] = await Promise.all([
      // 总余额 = 已完成入账 + 已完成出账（用于计算净值）
      this.prisma.paymentTransaction.aggregate({
        where: { ...baseWhere, status: 'completed', type: 'incoming' },
        _sum: { amount: true },
      }),
      // 可用余额（已完成入账的净额）
      this.prisma.paymentTransaction.aggregate({
        where: { ...baseWhere, status: 'completed', type: 'incoming' },
        _sum: { netAmount: true },
      }),
      // 冻结金额（pending + processing 的入账金额）
      this.prisma.paymentTransaction.aggregate({
        where: { ...baseWhere, status: { in: ['pending', 'processing'] }, type: 'incoming' },
        _sum: { amount: true },
      }),
      // 今日收入
      this.prisma.paymentTransaction.aggregate({
        where: {
          ...baseWhere,
          type: 'incoming',
          status: 'completed',
          createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) },
        },
        _sum: { amount: true },
      }),
      // 最近交易
      this.prisma.paymentTransaction.findMany({
        where: baseWhere,
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { channel: true },
      }),
    ]);

    const totalIncoming = allCompleted._sum?.amount || 0;
    const availableAmount = available?._sum?.netAmount || 0;

    return {
      accounts: [
        {
          id: 'default',
          name: '主账户',
          currency: 'USD',
          balance: availableAmount,
          available: availableAmount,
          frozen: frozen?._sum?.amount || 0,
        },
      ],
      todayIncome: todayIncome?._sum?.amount || 0,
      recentTransactions: txns.map((t) => ({
        id: String(t.id),
        description: t.description || `${t.channelName} ${t.type === 'incoming' ? '收款' : '付款'}`,
        amount: t.amount,
        currency: t.currency,
        type: t.type,
        status: t.status,
        channelName: t.channel?.name || t.channelName,
        counterparty: t.counterparty || '系统',
        date: t.createdAt.toISOString(),
      })),
    };
  }

  // ===== Withdraw =====
  async withdraw(body: any, userId?: number) {
    const { amount, method, channelId } = body;

    if (!amount || amount <= 0) {
      throw new Error('提现金额必须大于0');
    }

    // 查询可用余额
    const available = await this.prisma.paymentTransaction.aggregate({
      where: { userId, status: 'completed', type: 'incoming' },
      _sum: { netAmount: true },
    });

    const availAmount = available._sum.netAmount || 0;
    if (amount > availAmount) {
      throw new Error(`余额不足，可用余额: $${availAmount.toFixed(2)}`);
    }

    // 创建提现记录
    const fee = method === 'bank_wire' ? 15 : method === 'usdt' ? 1 : 0;
    const record = await this.prisma.paymentTransaction.create({
      data: {
        userId,
        channelId: channelId || null,
        channelName: method || 'bank_transfer',
        type: 'outgoing',
        amount,
        currency: body.currency || 'USD',
        fee,
        netAmount: amount - fee,
        status: 'pending',
        counterparty: body.accountInfo || 'withdrawal',
        description: `提现 - ${method || '银行转账'}`,
        reference: `WTH-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        metadata: JSON.stringify({ method, fee, requestAt: new Date().toISOString() }),
      },
    });

    return {
      success: true,
      id: record.id,
      reference: record.reference,
      status: 'pending',
      amount: record.amount,
      fee: record.fee,
      netAmount: record.netAmount,
      message: '提现申请已提交，请等待审核',
    };
  }

  // ===== Deposit / Recharge =====
  async deposit(body: any, userId?: number) {
    const { amount, currency, channel, description } = body;

    if (!amount || amount <= 0) {
      throw new Error('充值金额必须大于0');
    }

    // 创建充值订单记录
    const orderNo = `DEP-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const record = await this.prisma.paymentTransaction.create({
      data: {
        userId,
        channelId: null,
        channelName: channel || 'STRIPE',
        type: 'incoming',
        amount,
        currency: currency || 'USD',
        fee: 0,
        netAmount: amount,
        status: 'pending',
        description: description || `充值 $${amount}`,
        reference: orderNo,
        metadata: JSON.stringify({
          deposit: true,
          channel: channel || 'STRIPE',
          requestAt: new Date().toISOString(),
          mockMode: process.env.PAYMENT_MODE === 'mock',
        }),
      },
    });

    // Mock 模式：直接返回模拟支付成功结果
    if (process.env.PAYMENT_MODE === 'mock') {
      // 更新订单为已完成
      await this.prisma.paymentTransaction.update({
        where: { id: record.id },
        data: {
          status: 'completed',
          completedAt: new Date(),
        },
      });

      return {
        success: true,
        paymentId: `pi_mock_${orderNo}`,
        orderNo,
        paymentRecordId: record.id,
        status: 'completed',
        amount: record.amount,
        currency: record.currency,
        channel: channel || PaymentChannel.STRIPE,
        mock: true,
        message: 'Mock 模式：充值已直接完成',
      };
    }

    // 非 Mock 模式：返回待支付状态，前端可跳转到支付网关
    return {
      success: true,
      paymentId: orderNo,
      orderNo,
      paymentRecordId: record.id,
      status: 'pending',
      amount: record.amount,
      currency: record.currency,
      channel: channel || 'STRIPE',
      mock: false,
      message: '充值订单已创建，请完成支付',
      redirectUrl: `/payment-gateway/create`, // 前端可跳转到网关创建支付
    };
  }

  // ===== Reconciliation 对账 =====
  // 基于已完成交易生成本周对账数据（无独立对账表，按渠道汇总交易并与平台方数据进行对比）
  async reconciliation() {
    const now = new Date();
    const channels = await this.prisma.paymentChannel.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });

    // 计算本周起止
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() - 7);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(now);
    endOfWeek.setHours(23, 59, 59, 999);

    const formatPeriod = (start: Date, end: Date) => {
      const fmt = (d: Date) =>
        `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      return `${fmt(start)} ~ ${fmt(end)}`;
    };

    // 按渠道聚合
    const tasks: any[] = [];
    for (const ch of channels) {
      const thisWeek = await this.prisma.paymentTransaction.aggregate({
        where: {
          channelId: ch.id,
          status: 'completed',
          createdAt: { gte: startOfWeek, lte: endOfWeek },
        },
        _sum: { amount: true, fee: true },
        _count: { _all: true },
      });

      const ourTxCount = thisWeek._count._all || 0;
      const ourAmount = Number(thisWeek._sum.amount || 0);
      // 没有渠道结算单/余额 API 的真实数据时必须明确标记待获取，禁止伪造平台侧数据。
      // 渠道对账连接器接入后，由连接器填充 platformTxCount/platformAmount 并计算差异。
      const platformTxCount: number | null = null;
      const platformAmount: number | null = null;
      const diffCount: number | null = null;
      const diffAmount: number | null = null;
      const status = 'pending_provider_data' as const;

      tasks.push({
        id: ch.id,
        period: formatPeriod(startOfWeek, endOfWeek),
        channel: ch.name,
        platformTxCount,
        ourTxCount,
        diffCount,
        platformAmount,
        ourAmount: Number(ourAmount.toFixed(2)),
        diffAmount,
        status,
        diffDetails: [],
        providerDataAvailable: false,
        message: '渠道侧对账数据尚未接入，当前仅展示本地账本汇总',
      });
    }

    return { data: tasks, total: tasks.length };
  }

  // 触发对账任务：没有真实渠道数据连接器时明确拒绝，避免产生“任务已完成”的假象。
  async runReconciliation() {
    return {
      success: false,
      code: 'RECONCILIATION_PROVIDER_NOT_CONFIGURED',
      message: '尚未配置真实渠道对账连接器，未启动对账任务',
    };
  }
}
