import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class MediaService {
  constructor(private prisma: PrismaService) {}

  async list(query: any) {
    const { page = 1, pageSize = 20, platform, status, search } = query;
    const where: any = {};
    if (platform) where.platform = platform;
    if (status) where.status = status;
    if (search) where.OR = [{ title: { contains: search } }, { content: { contains: search } }];
    const [data, total] = await Promise.all([
      this.prisma.mediaPost.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { user: true },
      }),
      this.prisma.mediaPost.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  /** 已使用平台目录（按 platform 分组统计发文数与互动数据） */
  async platforms() {
    const groups = await this.prisma.mediaPost.groupBy({
      by: ['platform'],
      _count: { _all: true },
      _sum: { impressions: true, likes: true, shares: true },
    });
    return groups.map((g) => ({
      platform: g.platform,
      postCount: g._count._all,
      impressions: g._sum.impressions || 0,
      likes: g._sum.likes || 0,
      shares: g._sum.shares || 0,
    }));
  }

  /** 数据分析：可选 platform / 起止时间筛选 */
  async analytics(query: any) {
    const { platform, from, to } = query;
    const where: any = {};
    if (platform) where.platform = platform;
    if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) where.createdAt.lte = new Date(to);
    }
    const [totals, byPlatform] = await Promise.all([
      this.prisma.mediaPost.aggregate({
        where,
        _sum: { impressions: true, clicks: true, likes: true, shares: true, comments: true },
        _count: { _all: true },
      }),
      this.prisma.mediaPost.groupBy({
        by: ['platform'],
        where,
        _sum: { impressions: true, likes: true },
      }),
    ]);
    return {
      postCount: totals._count._all,
      impressions: totals._sum.impressions || 0,
      clicks: totals._sum.clicks || 0,
      likes: totals._sum.likes || 0,
      shares: totals._sum.shares || 0,
      comments: totals._sum.comments || 0,
      byPlatform,
    };
  }

  /** 直接发布（区别于 create 默认草稿态）；带 id 则把已有草稿/定时发文标记为已发布 */
  async publish(data: any) {
    if (data.imageUrls && typeof data.imageUrls !== 'string')
      data.imageUrls = JSON.stringify(data.imageUrls);
    if (data.id) {
      const { id, ...rest } = data;
      return this.prisma.mediaPost.update({
        where: { id: Number(id) },
        data: { ...rest, status: 'published', publishedAt: new Date() },
      });
    }
    return this.prisma.mediaPost.create({
      data: { ...data, status: 'published', publishedAt: new Date() },
    });
  }

  async detail(id: number) {
    return this.prisma.mediaPost.findUnique({ where: { id }, include: { user: true } });
  }

  async create(data: any) {
    if (data.imageUrls && typeof data.imageUrls !== 'string')
      data.imageUrls = JSON.stringify(data.imageUrls);
    return this.prisma.mediaPost.create({ data });
  }

  async update(id: number, data: any) {
    return this.prisma.mediaPost.update({ where: { id }, data });
  }

  async delete(id: number) {
    return this.prisma.mediaPost.delete({ where: { id } });
  }

  async stats() {
    const [total, published, draft, scheduled, platformStats] = await Promise.all([
      this.prisma.mediaPost.count(),
      this.prisma.mediaPost.count({ where: { status: 'published' } }),
      this.prisma.mediaPost.count({ where: { status: 'draft' } }),
      this.prisma.mediaPost.count({ where: { status: 'scheduled' } }),
      this.prisma.mediaPost.groupBy({
        by: ['platform'],
        _count: { _all: true },
        _sum: { impressions: true, likes: true },
      }),
    ]);
    return { total, published, draft, scheduled, byPlatform: platformStats };
  }
}
