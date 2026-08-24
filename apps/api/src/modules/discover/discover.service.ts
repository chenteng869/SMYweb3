import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class DiscoverService {
  constructor(private prisma: PrismaService) {}

  /**
   * 表为空时补一批种子数据。source 字段标注来源，架构上为接入真实第三方数据源预留：
   * 以后要接真实新闻/旅游资讯 API，只需要新增一个定时采集任务写入 source=对应 provider 名，
   * 这里的查询接口、以及前端消费逻辑完全不用改。
   */
  private async ensureSeed() {
    const count = await this.prisma.discoverContent.count();
    if (count > 0) return;
    const seed = [
      {
        type: 'news',
        title: '萨摩亚 SPV 架构 0 税费方案正式上线',
        summary: '面向跨境电商与数字资产管理的 SPV 公司结构现已开放注册申请。',
        category: '政策资讯',
      },
      {
        type: 'news',
        title: '全球支付通道新增 GrabPay 渠道',
        summary: '东南亚地区商户可通过 GrabPay 完成收付款，费率低至 0.5%。',
        category: '产品动态',
      },
      {
        type: 'news',
        title: 'DVSF 资金池本季度收益公布',
        summary: '本季度 DVSF 资金池平均年化收益率保持稳定增长。',
        category: '金融资讯',
      },
      {
        type: 'tourism',
        title: '萨摩亚阿皮亚跨境创业者接待中心',
        summary: '为跨境创业者提供落地对接、签证咨询与商务考察服务。',
        location: 'Apia, Samoa',
        category: '商务考察',
      },
      {
        type: 'tourism',
        title: '萨摩亚投资环境实地考察团',
        summary: '每月一期，实地了解当地营商环境与合规要求。',
        location: 'Apia, Samoa',
        category: '实地考察',
      },
      {
        type: 'live_schedule',
        title: 'SPV 公司注册实操直播',
        hostName: 'AI 顾问 · 税务专家',
        category: '公司注册',
      },
      {
        type: 'live_schedule',
        title: '跨境支付合规避坑指南',
        hostName: 'AI 顾问 · 合规专家',
        category: '合规',
      },
      {
        type: 'proposal',
        title: '2026 跨境电商出海资金结构优化方案',
        summary: '结合 SPV + 香港银行账户的组合方案，降低整体税负。',
        category: '解决方案',
      },
      {
        type: 'proposal',
        title: '数字资产合规托管服务',
        summary: '面向持有数字资产的创业者，提供合规托管与审计支持。',
        category: '解决方案',
      },
    ];
    await this.prisma.discoverContent.createMany({ data: seed as any });
  }

  private async listByType(type: string, limit = 20) {
    await this.ensureSeed();
    return this.prisma.discoverContent.findMany({
      where: { type, isActive: true },
      orderBy: { publishedAt: 'desc' },
      take: limit,
    });
  }

  news() {
    return this.listByType('news');
  }

  tourism() {
    return this.listByType('tourism');
  }

  liveSchedule() {
    return this.listByType('live_schedule');
  }

  /** 发现页视频：复用 Video 表，取最新发布的一批（不新建表） */
  async videos() {
    return this.prisma.video.findMany({
      where: { status: 'published' },
      orderBy: { publishedAt: 'desc' },
      take: 20,
    });
  }

  proposals() {
    return this.listByType('proposal');
  }

  /** 智能推荐：跨类型聚合，从各类内容里各挑几条 + 精选视频 */
  async recommendations() {
    await this.ensureSeed();
    const [news, tourism, proposals, videos] = await Promise.all([
      this.prisma.discoverContent.findMany({
        where: { type: 'news', isActive: true },
        take: 3,
        orderBy: { publishedAt: 'desc' },
      }),
      this.prisma.discoverContent.findMany({
        where: { type: 'tourism', isActive: true },
        take: 2,
        orderBy: { publishedAt: 'desc' },
      }),
      this.prisma.discoverContent.findMany({
        where: { type: 'proposal', isActive: true },
        take: 2,
        orderBy: { publishedAt: 'desc' },
      }),
      this.prisma.video.findMany({
        where: { status: 'published', isFeatured: true },
        take: 3,
        orderBy: { publishedAt: 'desc' },
      }),
    ]);
    return [
      ...news.map((n) => ({ ...n, source: 'news' })),
      ...tourism.map((t) => ({ ...t, source: 'tourism' })),
      ...proposals.map((p) => ({ ...p, source: 'proposal' })),
      ...videos.map((v) => ({ ...v, source: 'video' })),
    ];
  }
}
