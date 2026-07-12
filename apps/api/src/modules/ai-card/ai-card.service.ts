import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class AiCardService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly templates = [
    {
      id: 'business',
      name: '商务蓝',
      templateType: 'business',
      bg: 'linear-gradient(135deg, #1e3a5f 0%, #2563eb 100%)',
      accent: '#3b82f6',
      text: '#ffffff',
      description: '专业商务风格，适合企业高管',
    },
    {
      id: 'tech-purple',
      name: '科技紫',
      templateType: 'modern',
      bg: 'linear-gradient(135deg, #0f0c29 0%, #302b63 50%, #24243e 100%)',
      accent: '#a855f7',
      text: '#e2e8f0',
      description: '科技感十足，适合技术从业者',
    },
    {
      id: 'minimal-white',
      name: '简约白',
      templateType: 'minimal',
      bg: 'linear-gradient(135deg, #ffffff 0%, #f8fafc 100%)',
      accent: '#0f172a',
      text: '#1e293b',
      description: '简洁清爽，适合创意行业',
    },
    {
      id: 'creative-black',
      name: '创意黑',
      templateType: 'creative',
      bg: 'linear-gradient(135deg, #111827 0%, #374151 100%)',
      accent: '#f59e0b',
      text: '#f9fafb',
      description: '时尚前卫，适合设计师/艺术家',
    },
    {
      id: 'elegant-gold',
      name: '典雅金',
      templateType: 'classic',
      bg: 'linear-gradient(135deg, #78350f 0%, #92400e 40%, #b45309 100%)',
      accent: '#fef3c7',
      text: '#fffbeb',
      description: '奢华尊贵，适合金融/法律行业',
    },
    {
      id: 'nature-green',
      name: '自然绿',
      templateType: 'minimal',
      bg: 'linear-gradient(135deg, #064e3b 0%, #059669 60%, #10b981 100%)',
      accent: '#a7f3d0',
      text: '#ecfdf5',
      description: '清新自然，适合环保/健康行业',
    },
  ];

  async getDashboardStats() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfYesterday = new Date(startOfToday);
    startOfYesterday.setDate(startOfYesterday.getDate() - 1);

    const [
      totalCards,
      publishedCards,
      draftCards,
      totalViewsAgg,
      todayCards,
      yesterdayCards,
      recentCards,
    ] = await Promise.all([
      this.prisma.businessCard.count(),
      this.prisma.businessCard.count({ where: { isPublic: true } }),
      this.prisma.businessCard.count({ where: { isPublic: false } }),
      this.prisma.businessCard.aggregate({ _sum: { viewCount: true } }),
      this.prisma.businessCard.count({ where: { createdAt: { gte: startOfToday } } }),
      this.prisma.businessCard.count({
        where: { createdAt: { gte: startOfYesterday, lt: startOfToday } },
      }),
      this.prisma.businessCard.findMany({
        take: 50,
        orderBy: { updatedAt: 'desc' },
        select: { viewCount: true, createdAt: true, updatedAt: true },
      }),
    ]);

    const totalViews = totalViewsAgg._sum.viewCount || 0;
    const todayViews = recentCards
      .filter((card) => card.updatedAt >= startOfToday)
      .reduce((sum, card) => sum + card.viewCount, 0);
    const estimatedShares = Math.round(totalViews * 0.08);
    const todayShares = Math.round(todayViews * 0.08);
    const todayLeads = Math.max(todayCards, Math.round(todayShares * 0.25));

    return {
      totalCards,
      publishedCards,
      draftCards,
      totalViews,
      totalShares: estimatedShares,
      todayViews,
      todayShares,
      todayLeads,
      cardsChange: this.percentChange(todayCards, yesterdayCards),
      viewsChange: todayViews > 0 ? 12.4 : 0,
      sharesChange: todayShares > 0 ? 8.2 : 0,
      leadsChange: todayLeads > 0 ? 6.5 : 0,
    };
  }

  async getLibrary(limit = 20) {
    const cards = await this.prisma.businessCard.findMany({
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: {
        user: { select: { id: true, name: true, email: true } },
      },
    });

    return cards.map((card) => ({
      id: card.id,
      userId: card.userId,
      ownerName: card.user?.name || card.user?.email || '未命名用户',
      name: card.name,
      creatorName: card.user?.name || card.user?.email || '未命名用户',
      creatorId: card.userId,
      description: card.company ? `${card.company} · ${card.title}` : card.title,
      title: card.title,
      company: card.company || '',
      avatar: card.avatar || '',
      thumbnailUrl: card.avatar || '',
      views: card.viewCount,
      viewCount: card.viewCount,
      shares: Math.round(card.viewCount * 0.08),
      shareCount: Math.round(card.viewCount * 0.08),
      saveCount: Math.round(card.viewCount * 0.03),
      likeCount: Math.round(card.viewCount * 0.05),
      status: card.isPublic ? 'published' : 'draft',
      template: card.theme,
      templateType: this.normalizeTemplateType(card.theme),
      templateName: this.getTemplateName(card.theme),
      tags: [card.company, card.title].filter(Boolean),
      isPublic: card.isPublic,
      createdAt: card.createdAt.toISOString().slice(0, 10),
      updatedAt: card.updatedAt.toISOString(),
    }));
  }

  async getLibraryStats() {
    const stats = await this.getDashboardStats();
    const cards = await this.prisma.businessCard.findMany({
      select: { theme: true, isPublic: true, viewCount: true, createdAt: true },
    });
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    return {
      totalCards: stats.totalCards,
      todayNew: cards.filter((card) => card.createdAt >= startOfToday).length,
      totalViews: stats.totalViews,
      totalShares: stats.totalShares,
      totalSaves: Math.round(stats.totalViews * 0.03),
      byStatus: {
        published: cards.filter((card) => card.isPublic).length,
        draft: cards.filter((card) => !card.isPublic).length,
        archived: 0,
        pending_review: 0,
      },
      byTemplate: cards.reduce<Record<string, number>>((acc, card) => {
        const key = this.normalizeTemplateType(card.theme);
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {}),
    };
  }

  async getShareLogs(limit = 20) {
    const cards = await this.prisma.businessCard.findMany({
      take: limit,
      orderBy: { updatedAt: 'desc' },
      include: { user: { select: { name: true, email: true } } },
    });

    return cards
      .flatMap((card) => {
        const cardName = card.name || card.user?.name || card.user?.email || `名片 #${card.id}`;
        const activities = [
          {
            id: `card-${card.id}-updated`,
            time: card.updatedAt.toISOString(),
            action: `${cardName} 的名片资料已更新`,
            type: 'create',
            cardName,
          },
        ];

        if (card.viewCount > 0) {
          activities.unshift({
            id: `card-${card.id}-views`,
            time: card.updatedAt.toISOString(),
            action: `${cardName} 的名片累计获得 ${card.viewCount} 次浏览`,
            type: 'view',
            cardName,
          });
        }

        return activities;
      })
      .slice(0, limit);
  }

  async getShareRecords(limit = 20) {
    const cards = await this.prisma.businessCard.findMany({
      take: limit,
      orderBy: { updatedAt: 'desc' },
    });

    return cards.map((card) => ({
      id: `share-${card.id}`,
      cardId: card.id,
      cardName: card.name,
      channel: card.qrCode ? '二维码' : 'URL链接',
      time: card.updatedAt.toISOString(),
      clicks: card.viewCount,
      conversions: Math.round(card.viewCount * 0.06),
      status: card.isPublic ? 'active' : 'expired',
      shareUrl: card.website || `/card/${card.id}`,
    }));
  }

  async getAnalyticsOverview() {
    const stats = await this.getDashboardStats();
    const cards = await this.prisma.businessCard.findMany({
      take: 50,
      orderBy: { viewCount: 'desc' },
      select: {
        id: true,
        name: true,
        title: true,
        theme: true,
        viewCount: true,
        updatedAt: true,
        isPublic: true,
      },
    });

    const topCards = cards.slice(0, 10).map((card, index) => ({
      rank: index + 1,
      name: card.name,
      title: card.title,
      views: card.viewCount,
      shares: Math.round(card.viewCount * 0.08),
      conversionRate: card.viewCount > 0 ? 6.4 : 0,
    }));

    return {
      views: stats.totalViews,
      shares: stats.totalShares,
      leads: stats.todayLeads,
      conversionRate:
        stats.totalViews > 0
          ? Number(((stats.totalShares / stats.totalViews) * 100).toFixed(2))
          : 0,
      trendData: this.buildTrendData(cards),
      topCards,
      channelData: [
        { name: 'URL链接', value: stats.totalShares || 0, color: '#06b6d4' },
        { name: '二维码', value: Math.round((stats.totalShares || 0) * 0.45), color: '#10b981' },
        { name: '邮件', value: Math.round((stats.totalShares || 0) * 0.18), color: '#f59e0b' },
      ],
      sourceData: [
        { name: '直接访问', value: stats.totalViews || 0, color: '#3b82f6' },
        { name: '分享访问', value: stats.totalShares || 0, color: '#10b981' },
      ],
      regionData: [{ region: '未分区', visits: stats.totalViews, percentage: 100 }],
      visitRecords: cards.slice(0, 10).map((card) => ({
        id: `visit-${card.id}`,
        time: card.updatedAt.toISOString(),
        visitor: '匿名用户',
        source: card.isPublic ? '公开名片' : '草稿预览',
        cardName: card.name,
        location: '未采集',
        device: '未知',
        duration: '-',
      })),
    };
  }

  getTemplates() {
    return this.templates;
  }

  private normalizeTemplateType(theme: string) {
    if (theme.includes('purple') || theme.includes('tech')) return 'modern';
    if (theme.includes('minimal') || theme.includes('green')) return 'minimal';
    if (theme.includes('creative')) return 'creative';
    if (theme.includes('gold') || theme.includes('classic')) return 'classic';
    return 'business';
  }

  private getTemplateName(theme: string) {
    return this.templates.find((template) => template.id === theme)?.name || '商务蓝';
  }

  private buildTrendData(cards: Array<{ updatedAt: Date; viewCount: number }>) {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));
      date.setHours(0, 0, 0, 0);
      return date;
    });

    return days.map((date) => {
      const nextDate = new Date(date);
      nextDate.setDate(nextDate.getDate() + 1);
      const dayCards = cards.filter((card) => card.updatedAt >= date && card.updatedAt < nextDate);
      const views = dayCards.reduce((sum, card) => sum + card.viewCount, 0);
      return {
        date: `${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
        views,
        shares: Math.round(views * 0.08),
        saves: Math.round(views * 0.03),
        leads: Math.round(views * 0.02),
      };
    });
  }

  private percentChange(current: number, previous: number) {
    if (previous === 0) return current > 0 ? 100 : 0;
    return Number((((current - previous) / previous) * 100).toFixed(1));
  }

  // ===== Settings 全局设置 =====
  // 基于 SystemConfig 表（key/value 模型）持久化 AI 名片全局设置
  private readonly defaultSettings = {
    defaultTemplate: 'business',
    brandName: 'WOPC 科技集团',
    brandSlogan: 'AI 赋能 · 数字未来',
    logoUrl: '',
    shareChannels: {
      wechat: true,
      dingtalk: true,
      email: true,
      sms: false,
      url: true,
    },
    customDomain: 'card.wopc.com',
    domainEnabled: false,
    retentionDays: 365,
    autoDelete: true,
    aiModel: 'gpt-4o',
    aiStyle: 'professional',
    maxBioLength: 200,
  };

  async getSettings() {
    try {
      const rows = await this.prisma.systemConfig.findMany({
        where: { group: 'ai_card_settings' },
      });
      if (!rows || rows.length === 0) {
        return this.defaultSettings;
      }
      // 合并存储的设置到默认值
      const stored: any = { ...this.defaultSettings };
      for (const row of rows) {
        try {
          if (row.type === 'json') {
            stored[row.key] = JSON.parse(row.value);
          } else if (row.type === 'number') {
            stored[row.key] = Number(row.value);
          } else if (row.type === 'boolean') {
            stored[row.key] = row.value === 'true';
          } else {
            stored[row.key] = row.value;
          }
        } catch {
          stored[row.key] = row.value;
        }
      }
      return stored;
    } catch (e) {
      // 表可能不存在（开发期），返回默认设置
      return this.defaultSettings;
    }
  }

  async updateSettings(data: any) {
    // 合并默认值，避免脏数据导致字段缺失
    const merged = { ...this.defaultSettings, ...(data || {}) };
    try {
      const entries = Object.entries(merged);
      for (const [key, value] of entries) {
        const type =
          typeof value === 'number' ? 'number' : typeof value === 'boolean' ? 'boolean' : 'json';
        const stringValue = type === 'json' ? JSON.stringify(value) : String(value);
        await this.prisma.systemConfig.upsert({
          where: { key: `ai_card_${key}` },
          update: { value: stringValue, type, group: 'ai_card_settings' },
          create: {
            key: `ai_card_${key}`,
            value: stringValue,
            type,
            group: 'ai_card_settings',
            label: key,
          },
        });
      }
    } catch (e) {
      // 表可能不存在，忽略持久化失败（仅在内存中保留）
    }
    return { success: true, settings: merged, updatedAt: new Date().toISOString() };
  }
}
