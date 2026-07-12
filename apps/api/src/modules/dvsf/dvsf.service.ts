import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class DvsfService {
  private readonly logger = new Logger(DvsfService.name);

  constructor(private prisma: PrismaService) {}

  // ==================== 分红池管理 ====================

  /**
   * 创建分红池
   */
  async createPool(data: {
    name: string;
    totalAmount: number;
    period?: string;
    description?: string;
  }) {
    if (data.totalAmount <= 0) throw new BadRequestException('分红总额必须大于0');

    const pool = await this.prisma.dvsfPool.create({
      data: {
        name: data.name,
        totalAmount: String(data.totalAmount),
        period: data.period || 'quarterly',
        status: 'pending',
        distributed: '0',
        description: `创建于 ${new Date().toISOString()}`,
      },
    });

    this.logger.log(`[createPool] 创建分红池 | poolId=${pool.id} amount=${data.totalAmount}`);
    return pool;
  }

  /**
   * 计算分红（按DLC等级加权分配）
   */
  async calculateDividend(poolId: number) {
    const pool = await this.prisma.dvsfPool.findUnique({ where: { id: poolId } });
    if (!pool) throw new NotFoundException('分红池不存在');
    if (pool.status !== 'pending') throw new BadRequestException('该池已计算或发放中');

    // 获取所有达标用户及其等级
    const users = await this.prisma.user.findMany({
      where: { dlcLevel: { not: null }, isActive: true },
      select: { id: true, name: true, dvcBalance: true, dlcLevel: true },
    });

    const levels = await this.prisma.dlcLevel.findMany();
    const levelMap = new Map(levels.map((l) => [l.id, l]));

    // 按等级加权计算
    let totalWeight = 0;
    const userWeights: Array<{ userId: number; weight: number; levelName: string }> = [];

    for (const user of users) {
      const level = levelMap.get(user.dlcLevel!);
      if (!level) continue;

      // 等级倍率：越高权重越大
      const multiplier = 1 + level.sortOrder * 0.5;
      const userWeight = Number(user.dvcBalance) * multiplier;
      totalWeight += userWeight;

      userWeights.push({ userId: user.id, weight: userWeight, levelName: level.name });
    }

    // 计算每人应得分红，使用事务确保记录创建与池状态更新的原子性
    const remainingAmount =
      parseFloat(pool.totalAmount || '0') - parseFloat(pool.distributed || '0');

    return this.prisma.$transaction(async (tx) => {
      const records = [];

      for (const uw of userWeights) {
        const sharePercent = uw.weight / totalWeight;
        const dividendAmount = Math.round(remainingAmount * sharePercent * 100) / 100;

        if (dividendAmount > 0) {
          const record = await tx.dvsfRecord.create({
            data: {
              poolId,
              userId: uw.userId,
              amount: dividendAmount,
              status: 'pending',
            } as any,
          });
          records.push(record);
        }
      }

      // 更新池状态（在所有记录创建完成后）
      await tx.dvsfPool.update({
        where: { id: poolId },
        data: {
          status: 'calculated',
          description: `计算完成 | 用户数: ${records.length} | ${new Date().toISOString()}`,
        },
      });

      this.logger.log(`[calculateDividend] 计算完成 | poolId=${poolId} users=${records.length}`);

      return { poolId, userCount: records.length, totalAmount: remainingAmount, records };
    });
  }

  /**
   * 执行发放（使用事务批量更新余额）
   */
  async distribute(poolId: number) {
    const pool = await this.prisma.dvsfPool.findUnique({ where: { id: poolId } });
    if (!pool) throw new NotFoundException('分红池不存在');
    if (pool.status !== 'calculated') throw new BadRequestException('请先计算分红');

    const pendingRecords = await this.prisma.dvsfRecord.findMany({
      where: { poolId, status: 'pending' },
    });

    if (pendingRecords.length === 0) {
      this.logger.warn(`[distribute] ⚠️ 无待发放记录 | poolId=${poolId}`);
      return { poolId, distributedTotal: 0, successCount: 0, results: [] };
    }

    this.logger.log(`[distribute] 开始发放 | poolId=${poolId} 待发放数=${pendingRecords.length}`);

    let distributedTotal = 0;
    const results = [];

    // 使用主事务确保所有操作的原子性
    await this.prisma.$transaction(async (tx) => {
      for (const record of pendingRecords) {
        try {
          // 更新用户USDT余额
          await tx.user.update({
            where: { id: record.userId },
            data: { usdtBalance: { increment: record.amount } },
          });

          // 记录DVC交易
          await tx.dvcTransaction.create({
            data: {
              userId: record.userId,
              amount: record.amount,
              type: 'dividend',
              description: `DVSF分红 - ${pool.name}`,
              status: 'completed',
              balance: record.amount,
            } as any,
          });

          // 更新记录状态
          await tx.dvsfRecord.update({
            where: { id: record.id },
            data: { status: 'distributed' },
          });

          distributedTotal += record.amount;
          results.push({ userId: record.userId, success: true, amount: record.amount });
        } catch (err: any) {
          this.logger.error(`[distribute] 发放失败 | userId=${record.userId} error=${err.message}`);
          results.push({ userId: record.userId, success: false, error: err.message });
          // 事务中可以选择继续或抛出异常回滚所有操作
          // 这里选择继续，记录失败的用户
        }
      }

      // 更新池状态（在所有发放操作完成后）
      const currentDistributed = parseFloat(pool.distributed || '0');
      const newDistributed = (currentDistributed + distributedTotal).toFixed(2);
      await tx.dvsfPool.update({
        where: { id: poolId },
        data: {
          status: 'distributed',
          distributed: newDistributed,
          distributeAt: new Date(),
        },
      });
    });

    const successCount = results.filter((r) => r.success).length;
    this.logger.log(
      `[distribute] 发放完成 | poolId=${poolId} distributed=${distributedTotal} 成功=${successCount}/${results.length}`
    );

    return { poolId, distributedTotal, successCount, results };
  }

  /**
   * 我的分红记录
   */
  async myDividends(userId: number) {
    return this.prisma.dvsfRecord.findMany({
      where: { userId },
      include: { pool: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  /**
   * 分红池列表
   */
  async poolList() {
    return this.prisma.dvsfPool.findMany({ orderBy: { createdAt: 'desc' } });
  }

  /**
   * 分红池详情
   */
  async poolDetail(poolId: number) {
    const pool = await this.prisma.dvsfPool.findUnique({
      where: { id: poolId },
      include: {
        records: { take: 50, orderBy: { createdAt: 'desc' } },
      },
    });

    if (!pool) throw new NotFoundException('分红池不存在');

    const [totalRecords, pendingCount, distributedCount] = await Promise.all([
      this.prisma.dvsfRecord.count({ where: { poolId } }),
      this.prisma.dvsfRecord.count({ where: { poolId, status: 'pending' } }),
      this.prisma.dvsfRecord.count({ where: { poolId, status: 'distributed' } }),
    ]);

    return {
      ...pool,
      stats: {
        totalRecords,
        pendingCount,
        distributedCount,
        remaining: parseFloat(pool.totalAmount || '0') - parseFloat(pool.distributed || '0'),
      },
    };
  }

  // ==================== 原有方法保持兼容 ====================

  async listPools() {
    return this.poolList();
  }

  async updatePool(id: number, data: any) {
    return this.prisma.dvsfPool.update({ where: { id }, data });
  }

  async listRecords(query: any) {
    const { page = 1, pageSize = 20, poolId, status, userId } = query;
    const where: any = {};
    if (poolId) where.poolId = Number(poolId);
    if (status) where.status = status;
    if (userId) where.userId = Number(userId);
    const [data, total] = await Promise.all([
      this.prisma.dvsfRecord.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { pool: true },
      }),
      this.prisma.dvsfRecord.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async createRecord(data: any) {
    return this.prisma.dvsfRecord.create({ data });
  }

  async stats() {
    const [pools, pendingRecords] = await Promise.all([
      this.prisma.dvsfPool.findMany(),
      this.prisma.dvsfRecord.count({ where: { status: 'pending' } }),
    ]);
    const totalPool = pools.reduce((sum, p) => sum + parseFloat(p.totalAmount || '0'), 0);
    const totalDistributed = pools.reduce((sum, p) => sum + parseFloat(p.distributed || '0'), 0);
    return {
      poolCount: pools.length,
      totalPool,
      totalDistributed,
      pendingRecords,
    };
  }
}
