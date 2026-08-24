import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class DashboardService {
  constructor(private prisma: PrismaService) {}

  async stats() {
    const [
      userCount,
      companyCount,
      orderCount,
      videoCount,
      aiAgentCount,
      paymentChannelCount,
      dvcSum,
      totalRevenue,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.company.count(),
      this.prisma.order.count(),
      this.prisma.video.count(),
      this.prisma.aiAgent.count(),
      this.prisma.paymentChannel.count(),
      this.prisma.user.aggregate({ _sum: { dvcBalance: true } }),
      this.prisma.order.aggregate({ where: { status: 'completed' }, _sum: { amount: true } }),
    ]);

    const newUsersToday = await this.prisma.user.count({
      where: { createdAt: { gte: new Date(new Date().setHours(0, 0, 0, 0)) } },
    });
    const pendingKyc = await this.prisma.user.count({ where: { kycStatus: 'pending' } });
    const activeOrders = await this.prisma.order.count({
      where: { status: { in: ['new', 'processing', 'reviewing'] } },
    });
    const totalDvc = dvcSum._sum.dvcBalance || 0;
    const totalRevenueUsd = totalRevenue._sum.amount || 0;

    return {
      kpis: [
        {
          key: 'users',
          label: '注册用户',
          value: userCount,
          change: newUsersToday,
          changeType: 'up' as const,
          suffix: '人',
        },
        {
          key: 'companies',
          label: '注册公司',
          value: companyCount,
          changeType: 'neutral' as const,
          suffix: '家',
        },
        {
          key: 'orders',
          label: '工单总数',
          value: orderCount,
          change: activeOrders,
          changeType: 'up' as const,
          suffix: '单',
        },
        {
          key: 'revenue',
          label: '累计收入',
          value: totalRevenueUsd,
          prefix: '$',
          changeType: 'up' as const,
        },
        { key: 'dvc', label: 'DVC 总流通', value: totalDvc, changeType: 'neutral' as const },
        {
          key: 'videos',
          label: '视频总数',
          value: videoCount,
          changeType: 'neutral' as const,
          suffix: '个',
        },
        {
          key: 'ai_agents',
          label: 'AI 顾问',
          value: aiAgentCount,
          changeType: 'neutral' as const,
          suffix: '位',
        },
        {
          key: 'pending_kyc',
          label: '待审 KYC',
          value: pendingKyc,
          changeType: 'warning' as const,
          suffix: '人',
        },
      ],
    };
  }

  async recentActivities() {
    const [recentUsers, recentOrders, recentPayments, recentVideos] = await Promise.all([
      this.prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
      this.prisma.order.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { user: true },
      }),
      this.prisma.paymentTransaction.findMany({
        orderBy: { createdAt: 'desc' },
        take: 5,
        include: { channel: true },
      }),
      this.prisma.video.findMany({ orderBy: { publishedAt: 'desc' }, take: 5 }),
    ]);

    const activities = [
      ...recentUsers.map((u) => ({
        type: 'user',
        title: `新用户注册: ${u.name}`,
        time: u.createdAt,
        meta: { id: u.id, kyc: u.kycStatus },
      })),
      ...recentOrders.map((o) => ({
        type: 'order',
        title: `工单 ${o.orderNo}: ${o.title}`,
        time: o.createdAt,
        meta: { id: o.id, status: o.status, user: o.user?.name },
      })),
      ...recentPayments.map((p) => ({
        type: 'payment',
        title: `${p.type === 'incoming' ? '收款' : '付款'} ${p.amount} ${p.currency} via ${p.channelName}`,
        time: p.createdAt,
        meta: { id: p.id, status: p.status },
      })),
      ...recentVideos.map((v) => ({
        type: 'video',
        title: `视频发布: ${v.title}`,
        time: v.publishedAt,
        meta: { id: v.id, views: v.views },
      })),
    ];
    activities.sort((a, b) => b.time.getTime() - a.time.getTime());
    return activities.slice(0, 20);
  }

  /**
   * 个人仪表盘（h5-app 首页用）—— 与 stats() 的全局管理端 KPI 完全不同语义，
   * 这里只统计当前登录用户自己的数据。口径见 docs/H5_APP_ADMIN_ALIGNMENT_AUDIT.md：
   * revenue = 我已完成订单金额汇总；taxSaved = 已注册公司数 × 简化系数；
   * complianceScore = 40% KYC + 30% 合规文件齐全度 + 30% 待处理提醒。
   */
  async myDashboard(userId: number) {
    const now = new Date();
    const thisMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastMonthStart = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const [revenueThisMonth, revenueLastMonth, companyCount, companies, user, pendingOrderCount] =
      await Promise.all([
        this.prisma.order.aggregate({
          where: { userId, status: 'completed', completedAt: { gte: thisMonthStart } },
          _sum: { amount: true },
        }),
        this.prisma.order.aggregate({
          where: {
            userId,
            status: 'completed',
            completedAt: { gte: lastMonthStart, lt: thisMonthStart },
          },
          _sum: { amount: true },
        }),
        this.prisma.company.count({ where: { userId } }),
        this.prisma.company.findMany({ where: { userId }, select: { complianceStatus: true } }),
        this.prisma.user.findUnique({ where: { id: userId }, select: { kycStatus: true } }),
        this.prisma.order.count({
          where: { userId, status: { in: ['new', 'processing', 'reviewing'] } },
        }),
      ]);

    const revenueValue = revenueThisMonth._sum.amount || 0;
    const revenuePrev = revenueLastMonth._sum.amount || 0;
    const revenueChange =
      revenuePrev > 0
        ? ((revenueValue - revenuePrev) / revenuePrev) * 100
        : revenueValue > 0
          ? 100
          : 0;

    const TAX_SAVED_PER_COMPANY = 2500; // 简化估算系数，v1 占位，见审计文档
    const taxSavedValue = companyCount * TAX_SAVED_PER_COMPANY;

    const kycScore = user?.kycStatus === 'verified' ? 100 : user?.kycStatus === 'pending' ? 50 : 0;
    const complianceDocScore =
      companies.length > 0
        ? (companies.filter((c) => c.complianceStatus === 'good').length / companies.length) * 100
        : 100; // 还没注册公司时不倒扣分
    const pendingScore = Math.max(0, 100 - pendingOrderCount * 20);
    const complianceScore = Math.round(
      kycScore * 0.4 + complianceDocScore * 0.3 + pendingScore * 0.3
    );

    return {
      revenue: {
        value: revenueValue,
        currency: 'USD',
        change: Math.round(revenueChange * 10) / 10,
      },
      taxSaved: { value: taxSavedValue, currency: 'USD' },
      complianceScore: { value: complianceScore, max: 100 },
    };
  }

  /** 我的动态：基于自己的订单/支付/公司状态变更，替代原本打算复用的全局 recent-activities */
  async myActivities(userId: number) {
    const [orders, payments, companies] = await Promise.all([
      this.prisma.order.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10 }),
      this.prisma.paymentTransaction.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: 10,
      }),
      this.prisma.company.findMany({ where: { userId }, orderBy: { createdAt: 'desc' }, take: 10 }),
    ]);

    const activities = [
      ...orders.map((o) => ({
        type: 'order',
        title: `工单 ${o.orderNo}: ${o.title}`,
        time: o.createdAt,
        meta: { id: o.id, status: o.status },
      })),
      ...payments.map((p) => ({
        type: 'payment',
        title: `${p.type === 'incoming' ? '收款' : '付款'} ${p.amount} ${p.currency}`,
        time: p.createdAt,
        meta: { id: p.id, status: p.status },
      })),
      ...companies.map((c) => ({
        type: 'company',
        title: `「${c.name}」注册${c.status === 'active' ? '成功' : '中'}`,
        time: c.createdAt,
        meta: { id: c.id, status: c.status },
      })),
    ];
    activities.sort((a, b) => b.time.getTime() - a.time.getTime());
    return activities.slice(0, 20);
  }

  async chartData() {
    const days = 7;
    const userData: { date: string; value: number }[] = [];
    const orderData: { date: string; value: number }[] = [];
    const revenueData: { date: string; value: number }[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const dateStr = `${d.getMonth() + 1}/${d.getDate()}`;

      const [users, orders, revenue] = await Promise.all([
        this.prisma.user.count({ where: { createdAt: { gte: d, lt: next } } }),
        this.prisma.order.count({ where: { createdAt: { gte: d, lt: next } } }),
        this.prisma.order.aggregate({
          where: { createdAt: { gte: d, lt: next }, status: 'completed' },
          _sum: { amount: true },
        }),
      ]);
      userData.push({ date: dateStr, value: users });
      orderData.push({ date: dateStr, value: orders });
      revenueData.push({ date: dateStr, value: revenue._sum.amount || 0 });
    }
    return { userTrend: userData, orderTrend: orderData, revenueTrend: revenueData };
  }
}
