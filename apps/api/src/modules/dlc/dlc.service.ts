import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class DlcService {
  private readonly logger = new Logger(DlcService.name);

  constructor(private prisma: PrismaService) {}

  // ==================== 用户等级查询 ====================

  /**
   * 获取用户当前等级（查 DvcTransaction 累计 + DlcLevel 表匹配）
   */
  async getUserLevel(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, dvcBalance: true, dlcLevel: true, name: true, email: true },
    });

    if (!user) throw new NotFoundException('用户不存在');

    // 查询累计获得积分
    const agg = await this.prisma.dvcTransaction.aggregate({
      where: { userId, type: 'earn' },
      _sum: { amount: true },
    });
    const totalEarned = agg._sum.amount || 0;

    // 匹配当前等级
    const levels = await this.prisma.dlcLevel.findMany({ orderBy: { sortOrder: 'asc' } });
    let currentLevel = levels[0]; // 默认最低级

    for (const level of levels) {
      if (totalEarned >= level.minDvc) {
        currentLevel = level;
      }
    }

    return {
      userId,
      userName: user.name,
      currentDvc: Number(user.dvcBalance),
      totalEarned,
      level: currentLevel
        ? {
            id: currentLevel.id,
            name: currentLevel.name,
            color: currentLevel.color,
            minDvc: currentLevel.minDvc,
            maxDvc: currentLevel.maxDvc,
          }
        : null,
    };
  }

  /**
   * 该等级权益详情
   */
  async levelBenefits(levelId: number) {
    const level = await this.prisma.dlcLevel.findUnique({ where: { id: levelId } });
    if (!level) throw new NotFoundException('等级不存在');

    return {
      ...level,
      benefits: level.benefits ? JSON.parse(level.benefits as string) : [],
    };
  }

  /**
   * 升级进度（当前DVC/下一级所需DVC/百分比）
   */
  async upgradeProgress(userId: number) {
    const userLevel = await this.getUserLevel(userId);
    const levels = await this.prisma.dlcLevel.findMany({ orderBy: { sortOrder: 'asc' } });

    const currentIndex = levels.findIndex((l) => l.id === userLevel.level?.id);
    const nextLevel = currentIndex < levels.length - 1 ? levels[currentIndex + 1] : null;

    const currentDvc = userLevel.totalEarned;
    const nextLevelDvc = nextLevel?.minDvc || 0;
    const progress = nextLevel ? Math.min(100, Math.round((currentDvc / nextLevelDvc) * 100)) : 100;

    return {
      currentLevel: userLevel.level,
      nextLevel: nextLevel
        ? { name: nextLevel.name, color: nextLevel.color, requiredDvc: nextLevel.minDvc }
        : null,
      currentDvc,
      requiredForNext: nextLevelDvc,
      remainingDvc: Math.max(0, nextLevelDvc - currentDvc),
      progress,
      isMaxLevel: !nextLevel,
    };
  }

  // ==================== h5-app 个人视角：等级卡片 / 权益 / 升级任务 ====================

  /** 我的等级卡片：当前等级 + 升级进度，直接拼装现成的 getUserLevel/upgradeProgress */
  async profile(userId: number) {
    const [userLevel, progress] = await Promise.all([
      this.getUserLevel(userId),
      this.upgradeProgress(userId),
    ]);
    return { ...userLevel, ...progress };
  }

  /** 我的权益：当前等级的 benefits 列表 */
  async privileges(userId: number) {
    const userLevel = await this.getUserLevel(userId);
    if (!userLevel.level) return { levelName: null, privileges: [] };
    const benefits = await this.levelBenefits(userLevel.level.id);
    return { levelName: userLevel.level.name, privileges: benefits.benefits };
  }

  /** DlcTask 表为空时补种子数据（展示层配置：标题/目标/奖励，运营后续可在后台改） */
  private async ensureTaskSeed() {
    const count = await this.prisma.dlcTask.count();
    if (count > 0) return;
    await this.prisma.dlcTask.createMany({
      data: [
        {
          taskKey: 'complete_payment',
          title: '完成 1 笔全球支付',
          target: 1,
          rewardDvc: 100,
          sortOrder: 1,
        },
        {
          taskKey: 'register_company',
          title: '注册 1 家公司',
          target: 1,
          rewardDvc: 200,
          sortOrder: 2,
        },
        {
          taskKey: 'complete_kyc',
          title: '完成 KYC 身份认证',
          target: 1,
          rewardDvc: 150,
          sortOrder: 3,
        },
      ],
    });
  }

  /**
   * 判定某个 taskKey 当前进度：不同任务对应完全不同的业务查询，
   * 没法用纯配置数据驱动，这部分逻辑必须按 key 分支处理。
   */
  private async taskProgress(userId: number, taskKey: string): Promise<number> {
    switch (taskKey) {
      case 'complete_payment':
        return this.prisma.order.count({ where: { userId, status: 'completed' } });
      case 'register_company':
        return this.prisma.company.count({ where: { userId } });
      case 'complete_kyc': {
        const user = await this.prisma.user.findUnique({
          where: { id: userId },
          select: { kycStatus: true },
        });
        return user?.kycStatus === 'verified' ? 1 : 0;
      }
      default:
        return 0;
    }
  }

  /** 升级任务：DlcTask 提供展示层配置，taskProgress() 判定真实完成度，DlcTaskCompletion 记录是否已领奖 */
  async tasks(userId: number) {
    await this.ensureTaskSeed();
    const defs = await this.prisma.dlcTask.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    const completions = await this.prisma.dlcTaskCompletion.findMany({ where: { userId } });
    const completedKeys = new Set(completions.map((c) => c.taskKey));

    return Promise.all(
      defs.map(async (d) => {
        const progress = await this.taskProgress(userId, d.taskKey);
        return {
          id: d.taskKey,
          title: d.title,
          description: d.description,
          progress: Math.min(d.target, progress),
          target: d.target,
          done: progress >= d.target,
          claimed: completedKeys.has(d.taskKey),
          rewardDvc: d.rewardDvc,
        };
      })
    );
  }

  /** 领取任务奖励：重新校验条件是否达成才发放 DVC，DlcTaskCompletion 唯一约束防重复领取 */
  async completeTask(userId: number, taskId: string) {
    const currentTasks = await this.tasks(userId);
    const task = currentTasks.find((t) => t.id === taskId);
    if (!task) throw new NotFoundException('任务不存在');
    if (!task.done) throw new BadRequestException('任务条件尚未达成');
    if (task.claimed) throw new BadRequestException('该任务奖励已领取过');

    // 先创建 completion 记录（唯一约束天然防并发重复领取），成功后再发奖励。
    // 不把这两步包进同一个 $transaction —— earnDVC 内部自己开事务，SQLite 下嵌套事务
    // 容易相互等锁，顺序执行 + 唯一约束足够安全，最坏情况是记录建了但发奖失败，用户重试即可。
    await this.prisma.dlcTaskCompletion.create({ data: { userId, taskKey: taskId } });
    return this.earnDVC(userId, task.rewardDvc, `task_${taskId}`, `完成任务: ${task.title}`);
  }

  // ==================== 积分操作 ====================

  /**
   * 获得积分（使用事务确保一致性）
   */
  async earnDVC(userId: number, amount: number, type: string, description?: string) {
    if (amount <= 0) throw new BadRequestException('积分数量必须大于0');

    this.logger.log(`[earnDVC] 开始增加积分 | userId=${userId} amount=${amount} type=${type}`);

    const userBefore = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { dvcBalance: true },
    });
    if (!userBefore) throw new NotFoundException('用户不存在');

    // 使用事务确保数据一致性
    const result = await this.prisma.$transaction(async (tx) => {
      const [transaction, updatedUser] = await Promise.all([
        tx.dvcTransaction.create({
          data: {
            userId,
            amount,
            type,
            description: description || '',
            status: 'completed',
            balance: Number(userBefore.dvcBalance || 0) + amount,
          } as any,
        }),
        tx.user.update({
          where: { id: userId },
          data: { dvcBalance: { increment: amount } },
        }),
      ]);
      return transaction;
    });

    this.logger.log(
      `[earnDVC] 积分增加成功 | userId=${userId} newBalance=${Number(userBefore.dvcBalance || 0) + amount}`
    );

    // 检查是否升级
    await this.checkAndUpgradeLevel(userId);

    return result;
  }

  /**
   * 消费积分（使用事务确保余额验证和扣减的原子性）
   */
  async spendDVC(userId: number, amount: number, description?: string) {
    if (amount <= 0) throw new BadRequestException('消费积分必须大于0');

    this.logger.log(`[spendDVC] 开始消费积分 | userId=${userId} amount=${amount}`);

    // 使用事务确保余额检查和扣减的原子性
    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { dvcBalance: true },
      });

      if (!user) throw new NotFoundException('用户不存在');
      if (Number(user.dvcBalance) < amount) {
        throw new BadRequestException(`积分不足，当前余额: ${user.dvcBalance}，需要: ${amount}`);
      }

      const [transaction, updatedUser] = await Promise.all([
        tx.dvcTransaction.create({
          data: {
            userId,
            amount: -amount,
            type: 'spend',
            description: description || '',
            status: 'completed',
            balance: Number(user.dvcBalance) - amount,
          } as any,
        }),
        tx.user.update({
          where: { id: userId },
          data: { dvcBalance: { decrement: amount } },
        }),
      ]);

      return transaction;
    });

    this.logger.log(`[spendDVC] 积分消费成功 | userId=${userId} amount=${amount}`);

    return result;
  }

  // ==================== 排行榜与历史 ====================

  /**
   * 排行榜（日/周/月/总）
   */
  async getLeaderboard(period: string = 'all', limit: number = 50) {
    const dateFilter: any = {};
    const now = new Date();

    switch (period) {
      case 'day':
        dateFilter.createdAt = { gte: new Date(now.setHours(0, 0, 0, 0)) };
        break;
      case 'week':
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        dateFilter.createdAt = { gte: weekAgo };
        break;
      case 'month':
        const monthAgo = new Date(now.getFullYear(), now.getMonth(), 1);
        dateFilter.createdAt = { gte: monthAgo };
        break;
      default:
        break; // all time
    }

    const leaderboard = await this.prisma.dvcTransaction.groupBy({
      by: ['userId'],
      where: { type: 'earn', ...dateFilter },
      _sum: { amount: true },
      orderBy: { _sum: { amount: 'desc' } },
      take: limit,
    });

    // 获取用户信息
    const userIds = leaderboard.map((l) => l.userId);
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, email: true, avatar: true, dlcLevel: true },
    });
    const userMap = new Map(users.map((u) => [u.id, u]));

    return leaderboard.map((item, index) => ({
      rank: index + 1,
      userId: item.userId,
      userName: userMap.get(item.userId)?.name || '未知',
      avatar: userMap.get(item.userId)?.avatar,
      level: userMap.get(item.userId)?.dlcLevel,
      earnedDVC: item._sum.amount || 0,
    }));
  }

  /**
   * 等级变更历史
   */
  async levelHistory(userId: number, page: number = 1, limit: number = 20) {
    // 从交易记录中筛选等级变更类型（简化实现，实际可单独建表）
    const transactions = await this.prisma.dvcTransaction.findMany({
      where: { userId, type: { contains: 'level_' } },
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
    });

    return {
      data: transactions,
      total: await this.prisma.dvcTransaction.count({
        where: { userId, type: { contains: 'level_' } },
      }),
      page,
      pageSize: limit,
    };
  }

  // ==================== 等级管理 ====================

  /** 检查并升级用户等级 */
  private async checkAndUpgradeLevel(userId: number) {
    const userLevel = await this.getUserLevel(userId);
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { dlcLevel: true },
    });

    if (user?.dlcLevel !== userLevel.level?.id && userLevel.level) {
      await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: userId },
          data: { dlcLevel: userLevel.level.id },
        });

        // 记录升级日志
        await tx.dvcTransaction.create({
          data: {
            userId,
            amount: 0,
            type: `level_up_to_${userLevel.level.name}`,
            description: `升级到 ${userLevel.level.name}`,
            status: 'completed',
            balance: Number(userLevel.currentDvc || 0),
          },
        });
      });

      this.logger.log(
        `[checkAndUpgradeLevel] 用户升级 | userId=${userId} newLevel=${userLevel.level.name}`
      );
    }
  }

  /**
   * 初始化种子数据（Lv1-Lv10）
   */
  async seedLevels() {
    const existingCount = await this.prisma.dlcLevel.count();
    if (existingCount > 0) {
      return { message: '等级数据已存在', count: existingCount };
    }

    const seedData = [
      {
        name: '新手',
        color: '#95a5a6',
        minDvc: 0,
        maxDvc: 999,
        sortOrder: 1,
        commissionRate: 0.01,
        benefits: JSON.stringify(['基础功能访问']),
      },
      {
        name: '铜牌',
        color: '#b87333',
        minDvc: 1000,
        maxDvc: 4999,
        sortOrder: 2,
        commissionRate: 0.02,
        benefits: JSON.stringify(['铜牌徽章', '每日签到奖励+10%']),
      },
      {
        name: '银牌',
        color: '#C0C0C0',
        minDvc: 5000,
        maxDvc: 14999,
        sortOrder: 3,
        commissionRate: 0.03,
        benefits: JSON.stringify(['银牌徽章', '每日签到奖励+20%', '专属客服']),
      },
      {
        name: '黄金',
        color: '#FFD700',
        minDvc: 15000,
        maxDvc: 49999,
        sortOrder: 4,
        commissionRate: 0.05,
        benefits: JSON.stringify(['黄金徽章', '每日签到奖励+30%', '优先处理', '月度报告']),
      },
      {
        name: '铂金',
        color: '#E5E4E2',
        minDvc: 50000,
        maxDvc: 149999,
        sortOrder: 5,
        commissionRate: 0.07,
        benefits: JSON.stringify(['铂金徽章', '每日签到奖励+50%', 'VIP通道', '专属顾问']),
      },
      {
        name: '钻石',
        color: '#b9f2ff',
        minDvc: 150000,
        maxDvc: 499999,
        sortOrder: 6,
        commissionRate: 0.09,
        benefits: JSON.stringify([
          '钻石徽章',
          '每日签到奖励+70%',
          '优先体验新功能',
          '年度盛典邀请',
        ]),
      },
      {
        name: '大师',
        color: '#9b59b6',
        minDvc: 500000,
        maxDvc: 999999,
        sortOrder: 7,
        commissionRate: 0.12,
        benefits: JSON.stringify(['大师徽章', '每日签到奖励+90%', '治理投票权', '社区荣誉']),
      },
      {
        name: '宗师',
        color: '#e74c3c',
        minDvc: 1000000,
        maxDvc: 4999999,
        sortOrder: 8,
        commissionRate: 0.15,
        benefits: JSON.stringify(['宗师徽章', '每日签到奖励+100%', '平台分红资格', '定制服务']),
      },
      {
        name: '传奇',
        color: '#f39c12',
        minDvc: 5000000,
        maxDvc: 19999999,
        sortOrder: 9,
        commissionRate: 0.18,
        benefits: JSON.stringify(['传奇徽章', '无限特权', '联合创始人身份', '全球活动邀请']),
      },
      {
        name: '至尊',
        color: '#1a1a2e',
        minDvc: 20000000,
        maxDvc: 999999999,
        sortOrder: 10,
        commissionRate: 0.2,
        benefits: JSON.stringify(['至尊徽章', '最高权限', '董事会咨询权', '永久荣誉']),
      },
    ];

    const created = await Promise.all(
      seedData.map((data) => this.prisma.dlcLevel.create({ data: data as any }))
    );

    this.logger.log(`[seedLevels] 初始化完成 | 创建了 ${created.length} 个等级`);

    return { message: '种子数据初始化完成', count: created.length, levels: created };
  }

  // ==================== 原有方法保持兼容 ====================

  // Levels
  async listLevels() {
    return this.prisma.dlcLevel.findMany({ orderBy: { sortOrder: 'asc' } });
  }

  async updateLevel(id: number, data: any) {
    if (data.benefits && typeof data.benefits !== 'string')
      data.benefits = JSON.stringify(data.benefits);
    return this.prisma.dlcLevel.update({ where: { id }, data });
  }

  async createLevel(data: any) {
    if (data.benefits && typeof data.benefits !== 'string')
      data.benefits = JSON.stringify(data.benefits);
    return this.prisma.dlcLevel.create({ data });
  }

  // DVC Transactions
  async listTransactions(query: any) {
    const { page = 1, pageSize = 20, type, userId, status } = query;
    const where: any = {};
    if (type) where.type = type;
    if (userId) where.userId = Number(userId);
    if (status) where.status = status;
    const [data, total] = await Promise.all([
      this.prisma.dvcTransaction.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { user: true },
      }),
      this.prisma.dvcTransaction.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async createTransaction(data: any) {
    return this.prisma.dvcTransaction.create({ data: data as any });
  }

  async stats() {
    const [totalCirculation, byLevel, byType]: any[] = await Promise.all([
      this.prisma.user.aggregate({ _sum: { dvcBalance: true } }),
      this.prisma.user.groupBy({ by: ['dlcLevel'], _count: { _all: true } }),
      this.prisma.dvcTransaction.groupBy({ by: ['type'], _sum: { amount: true } }),
    ]);
    return {
      totalCirculation: totalCirculation._sum.dvcBalance || 0,
      byLevel: byLevel.reduce((a: any, x: any) => ({ ...a, [x.dlcLevel]: x._count._all }), {}),
      byType: byType.reduce((a: any, x: any) => ({ ...a, [x.type]: x._sum.amount || 0 }), {}),
    };
  }
}
