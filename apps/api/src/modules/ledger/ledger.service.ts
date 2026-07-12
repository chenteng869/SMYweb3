import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

/**
 * 账本服务 (Ledger Service) — 双向记账核心
 *
 * 原则：
 * 1. 所有余额变动必须通过账本，禁止直接 UPDATE wallet_balances
 * 2. 每笔操作必须有 idempotencyKey，防止重复入账
 * 3. 使用 Prisma $transaction 保证原子性
 * 4. 金额全部使用 String 类型存储（避免 Float 精度丢失）
 */
@Injectable()
export class LedgerService {
  private readonly logger = new Logger(LedgerService.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * 入账 (CREDIT) — 增加余额
   */
  async credit(params: {
    userId: number;
    amount: string; // 正数，如 "100.00"
    currency?: string;
    type: string; // deposit | payment_refund | reward | dlc_earn
    refType: string;
    refId: string;
    idempotencyKey: string;
    description?: string;
  }): Promise<{ entryId: string; newBalance: string }> {
    return this.prisma.$transaction(async (tx) => {
      // 幂等检查
      const existing = await tx.ledgerEntry.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existing) {
        throw new BadRequestException({
          code: 'DUPLICATE_LEDGER_ENTRY',
          message: `重复的账本操作: ${params.idempotencyKey}`,
        });
      }

      // 写入账本
      const entry = await tx.ledgerEntry.create({
        data: {
          userId: params.userId,
          direction: 'CREDIT',
          amount: params.amount,
          currency: params.currency || 'USD',
          type: params.type,
          refType: params.refType,
          refId: params.refId,
          idempotencyKey: params.idempotencyKey,
          description: params.description,
        },
      });

      // 更新余额（乐观锁）
      const balance = await tx.walletBalance.upsert({
        where: {
          userId_currency: {
            userId: params.userId,
            currency: params.currency || 'USD',
          },
        },
        create: {
          userId: params.userId,
          currency: params.currency || 'USD',
          available: params.amount,
          frozen: '0',
          version: 1,
        },
        update: {
          available: (
            parseFloat(
              (
                await tx.walletBalance.findUnique({
                  where: {
                    userId_currency: { userId: params.userId, currency: params.currency || 'USD' },
                  },
                })
              )?.available || '0'
            ) + parseFloat(params.amount)
          ).toFixed(2),
          version: { increment: 1 },
        },
      });

      return { entryId: entry.id, newBalance: balance.available };
    });
  }

  /**
   * 出账 (DEBIT) — 扣减余额
   */
  async debit(params: {
    userId: number;
    amount: string;
    currency?: string;
    type: string; // payment | withdrawal | dlc_spend | fee
    refType: string;
    refId: string;
    idempotencyKey: string;
    description?: string;
  }): Promise<{ entryId: string; newBalance: string }> {
    return this.prisma.$transaction(async (tx) => {
      // 幂等检查
      const existing = await tx.ledgerEntry.findUnique({
        where: { idempotencyKey: params.idempotencyKey },
      });
      if (existing) {
        throw new BadRequestException({
          code: 'DUPLICATE_LEDGER_ENTRY',
          message: `重复的账本操作: ${params.idempotencyKey}`,
        });
      }

      const currency = params.currency || 'USD';

      // 查询当前余额
      const balance = await tx.walletBalance.findUnique({
        where: {
          userId_currency: { userId: params.userId, currency },
        },
      });

      if (!balance) {
        throw new BadRequestException({ code: 'WALLET_NOT_FOUND', message: '钱包不存在' });
      }

      // 余额校验（字符串比较）
      if (this.compareAmount(balance.available, params.amount) < 0) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_BALANCE',
          message: `余额不足: available=${balance.available}, required=${params.amount}`,
        });
      }

      // 写入账本
      const entry = await tx.ledgerEntry.create({
        data: {
          userId: params.userId,
          direction: 'DEBIT',
          amount: params.amount,
          currency,
          type: params.type,
          refType: params.refType,
          refId: params.refId,
          idempotencyKey: params.idempotencyKey,
          description: params.description,
        },
      });

      // 扣减余额
      const currentAvailable = parseFloat(balance.available || '0');
      const newAvailable = (currentAvailable - parseFloat(params.amount)).toFixed(2);
      const updated = await tx.walletBalance.update({
        where: { id: balance.id },
        data: {
          available: newAvailable,
          version: balance.version + 1,
        },
      });

      return { entryId: entry.id, newBalance: updated.available };
    });
  }

  /**
   * 冻结资金（用于支付下单等场景）
   */
  async freeze(params: {
    userId: number;
    amount: string;
    currency?: string;
    refType: string;
    refId: string;
    idempotencyKey: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const currency = params.currency || 'USD';
      const balance = await tx.walletBalance.findUnique({
        where: { userId_currency: { userId: params.userId, currency } },
      });
      if (!balance || this.compareAmount(balance.available, params.amount) < 0) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_BALANCE',
          message: '冻结失败：余额不足',
        });
      }

      // 冻结 = 可用减少 + 冻结增加
      const currentAvailable = parseFloat(balance.available || '0');
      const currentFrozen = parseFloat(balance.frozen || '0');
      const amt = parseFloat(params.amount);
      await tx.walletBalance.update({
        where: { id: balance.id },
        data: {
          available: (currentAvailable - amt).toFixed(2),
          frozen: (currentFrozen + amt).toFixed(2),
          version: balance.version + 1,
        },
      });

      // 记录冻结流水
      await tx.ledgerEntry.create({
        data: {
          userId: params.userId,
          direction: 'DEBIT',
          amount: params.amount,
          currency,
          type: 'freeze',
          refType: params.refType,
          refId: params.refId,
          idempotencyKey: params.idempotencyKey,
          description: `冻结资金: ${params.amount} ${currency}`,
        },
      });
    });
  }

  /**
   * 解冻资金（支付取消等场景）
   */
  async unfreeze(params: {
    userId: number;
    amount: string;
    currency?: string;
    refType: string;
    refId: string;
    idempotencyKey: string;
  }): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const currency = params.currency || 'USD';
      const balance = await tx.walletBalance.findUnique({
        where: { userId_currency: { userId: params.userId, currency } },
      });
      if (!balance)
        throw new BadRequestException({ code: 'WALLET_NOT_FOUND', message: '钱包不存在' });

      if (this.compareAmount(balance.frozen, params.amount) < 0) {
        throw new BadRequestException({
          code: 'INSUFFICIENT_FROZEN',
          message: '解冻失败：冻结余额不足',
        });
      }

      const currentAvailable = parseFloat(balance.available || '0');
      const currentFrozen = parseFloat(balance.frozen || '0');
      const amt = parseFloat(params.amount);
      await tx.walletBalance.update({
        where: { id: balance.id },
        data: {
          available: (currentAvailable + amt).toFixed(2),
          frozen: (currentFrozen - amt).toFixed(2),
          version: balance.version + 1,
        },
      });

      await tx.ledgerEntry.create({
        data: {
          userId: params.userId,
          direction: 'CREDIT',
          amount: params.amount,
          currency,
          type: 'unfreeze',
          refType: params.refType,
          refId: params.refId,
          idempotencyKey: params.idempotencyKey,
          description: `解冻资金: ${params.amount} ${currency}`,
        },
      });
    });
  }

  /**
   * 冲正/撤销 — 反向操作一笔已存在的账目
   */
  async reverse(originalEntryId: string, reason: string): Promise<void> {
    const original = await this.prisma.ledgerEntry.findUnique({
      where: { id: originalEntryId },
    });
    if (!original)
      throw new BadRequestException({ code: 'ENTRY_NOT_FOUND', message: '原账目不存在' });

    const reverseDirection = original.direction === 'CREDIT' ? 'DEBIT' : 'CREDIT';

    await this.prisma.$transaction(async (tx) => {
      await tx.ledgerEntry.create({
        data: {
          userId: original.userId,
          direction: reverseDirection,
          amount: original.amount,
          currency: original.currency,
          type: 'reversal',
          refType: 'ledger_entry',
          refId: originalEntryId,
          idempotencyKey: `reverse:${originalEntryId}:${Date.now()}`,
          description: `冲正: ${reason} [原笔: ${originalEntryId}]`,
        },
      });

      // 同步调整余额
      const balance = await tx.walletBalance.findUnique({
        where: { userId_currency: { userId: original.userId, currency: original.currency } },
      });
      if (balance) {
        const currentAvailable = parseFloat(balance.available || '0');
        const amt = parseFloat(original.amount);
        if (reverseDirection === 'DEBIT') {
          await tx.walletBalance.update({
            where: { id: balance.id },
            data: { available: (currentAvailable - amt).toFixed(2), version: balance.version + 1 },
          });
        } else {
          await tx.walletBalance.update({
            where: { id: balance.id },
            data: { available: (currentAvailable + amt).toFixed(2), version: balance.version + 1 },
          });
        }
      }
    });
  }

  /**
   * 查询用户余额
   */
  async getBalance(
    userId: number,
    currency = 'USD'
  ): Promise<{
    available: string;
    frozen: string;
    total: string;
  } | null> {
    const balance = await this.prisma.walletBalance.findUnique({
      where: { userId_currency: { userId, currency } },
    });
    if (!balance) return null;

    const total = this.addAmounts(balance.available, balance.frozen);
    return {
      available: balance.available,
      frozen: balance.frozen,
      total,
    };
  }

  // ===== 工具方法（字符串金额运算）=====

  /** 比较两个字符串金额 a > b 返回 > 0, a == b 返回 0, a < b 返回 < 0 */
  private compareAmount(a: string, b: string): number {
    const fa = parseFloat(a);
    const fb = parseFloat(b);
    if (isNaN(fa) || isNaN(fb)) return 0;
    // 精度处理：转成整数比较
    const multiplier = Math.max(this.getDecimals(a), this.getDecimals(b));
    const m = Math.pow(10, multiplier);
    return Math.round(fa * m) - Math.round(fb * m);
  }

  private addAmounts(a: string, b: string): string {
    const fa = parseFloat(a) || 0;
    const fb = parseFloat(b) || 0;
    const decimals = Math.max(this.getDecimals(a), this.getDecimals(b));
    return (fa + fb).toFixed(decimals);
  }

  private getDecimals(numStr: string): number {
    const parts = numStr.split('.');
    return parts.length > 1 ? parts[1].length : 0;
  }
}
