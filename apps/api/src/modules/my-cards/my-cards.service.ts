import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class MyCardsService {
  constructor(private prisma: PrismaService) {}

  async my(userId: number) {
    return this.prisma.businessCard.findFirst({ where: { userId } });
  }

  async generate(userId: number, data: any) {
    const existing = await this.prisma.businessCard.findFirst({ where: { userId } });
    if (existing) {
      throw new BadRequestException('已有名片，如需修改请使用更新接口');
    }
    return this.prisma.businessCard.create({
      data: {
        userId,
        name: data.name,
        title: data.title,
        company: data.company,
        phone: data.phone,
        email: data.email,
        website: data.website,
        avatar: data.avatar,
        theme: data.theme || 'default',
      },
    });
  }

  async update(userId: number, data: any) {
    const existing = await this.prisma.businessCard.findFirst({ where: { userId } });
    if (!existing) {
      throw new NotFoundException('还没有名片，请先生成');
    }
    return this.prisma.businessCard.update({ where: { id: existing.id }, data });
  }

  /**
   * 名片广场：BusinessCard 模型没有「收藏」关联表，用「公开名片列表」
   * （isPublic=true，排除自己）替代原本前端设想的「收藏集」概念。
   */
  async collection(userId: number, query: any) {
    const { page = 1, pageSize = 20 } = query;
    const where = { userId };
    const [data, total] = await Promise.all([
      this.prisma.businessCardCollection.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { card: true },
      }),
      this.prisma.businessCardCollection.count({ where }),
    ]);
    return {
      data: data.map((item) => ({ ...item.card, collectedAt: item.createdAt })),
      total,
      page: Number(page),
      pageSize: Number(pageSize),
    };
  }

  /**
   * 「交换」名片：没有双向好友关系表支撑，简化为「查看并记录一次浏览」，
   * 返回对方名片详情（对应扫码交换后看到对方名片的场景）。
   */
  async exchange(userId: number, cardId: number) {
    const card = await this.prisma.businessCard.findUnique({ where: { id: cardId } });
    if (!card) throw new NotFoundException('名片不存在');
    if (!card.isPublic) throw new BadRequestException('该名片未公开，无法交换');
    if (card.userId === userId) throw new BadRequestException('不能收藏自己的名片');
    await this.prisma.businessCard.update({
      where: { id: cardId },
      data: { viewCount: { increment: 1 } },
    });
    return this.prisma.businessCardCollection.upsert({
      where: { userId_cardId: { userId, cardId } },
      update: {},
      create: { userId, cardId },
      include: { card: true },
    });
  }

  async removeFromCollection(userId: number, cardId: number) {
    await this.prisma.businessCardCollection.deleteMany({ where: { userId, cardId } });
    return { success: true };
  }
}
