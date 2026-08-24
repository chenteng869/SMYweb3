import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { randomBytes } from 'crypto';

@Injectable()
export class WalletsService {
  constructor(private prisma: PrismaService) {}

  /** 生成登录/绑定 Nonce */
  async createNonce(walletAddress: string, purpose: string = 'login') {
    const nonce = `WOPC-${purpose}:${randomBytes(16).toString('hex')}`;
    const expiredAt = new Date(Date.now() + 5 * 60 * 1000); // 5分钟
    await this.prisma.walletNonce.create({
      data: { walletAddress: walletAddress.toLowerCase(), nonce, purpose, expiredAt },
    });
    return { nonce, expiredAt, walletAddress };
  }

  /** 验证并消费 Nonce */
  async consumeNonce(walletAddress: string, nonce: string, purpose: string = 'login') {
    const record = await this.prisma.walletNonce.findFirst({
      where: { walletAddress: walletAddress.toLowerCase(), nonce, purpose, used: false },
    });
    if (!record) return false;
    if (new Date() > record.expiredAt) {
      await this.prisma.walletNonce.delete({ where: { id: record.id } });
      return false;
    }
    await this.prisma.walletNonce.update({ where: { id: record.id }, data: { used: true } });
    return true;
  }

  /** 绑定钱包 */
  async bindWallet(
    userId: number,
    didId: number,
    data: { walletAddress: string; chainId: string; walletType: string; role: string }
  ) {
    const existing = await this.prisma.walletAccount.findUnique({
      where: {
        walletAddress_chainId: {
          walletAddress: data.walletAddress.toLowerCase(),
          chainId: data.chainId,
        },
      },
    });
    if (existing) throw new BadRequestException('WALLET_ALREADY_BOUND');

    const isPrimary = data.role === 'primary';
    if (isPrimary) {
      await this.prisma.walletAccount.updateMany({
        where: { userId, isPrimary: true },
        data: { isPrimary: false },
      });
    }

    return this.prisma.walletAccount.create({
      data: {
        userId,
        didId,
        walletAddress: data.walletAddress.toLowerCase(),
        chainId: data.chainId,
        walletType: data.walletType,
        role: data.role,
        isPrimary,
      },
    });
  }

  /** 解绑钱包 */
  async unbindWallet(userId: number, walletAddress: string) {
    const wallet = await this.prisma.walletAccount.findFirst({
      where: { userId, walletAddress: walletAddress.toLowerCase() },
    });
    if (!wallet) throw new NotFoundException('WALLET_NOT_FOUND');
    if (wallet.isPrimary) throw new BadRequestException('CANNOT_UNBIND_PRIMARY_WALLET');
    return this.prisma.walletAccount.update({
      where: { id: wallet.id },
      data: { unlinkedAt: new Date(), riskStatus: 'normal' },
    });
  }

  /** 查询用户钱包列表 */
  async listWallets(userId: number) {
    return this.prisma.walletAccount.findMany({ where: { userId, unlinkedAt: null } });
  }

  /** 设置主钱包 */
  async setPrimaryWallet(walletAccountId: number, userId: number) {
    const wallet = await this.prisma.walletAccount.findFirst({
      where: { id: walletAccountId, userId },
    });
    if (!wallet) throw new NotFoundException('WALLET_NOT_FOUND');

    // 先取消其他主钱包，再设置新的主钱包 — 必须原子操作
    return this.prisma.$transaction(async (tx) => {
      await tx.walletAccount.updateMany({
        where: { userId, isPrimary: true },
        data: { isPrimary: false },
      });

      return tx.walletAccount.update({
        where: { id: walletAccountId },
        data: { isPrimary: true },
      });
    });
  }

  /** 查询链上余额（调 RPC） */
  async walletBalance(walletAddress: string): Promise<{
    address: string;
    nativeBalance: string;
    usdtBalance: string;
    chainId: number;
  }> {
    try {
      // Mock 模式：返回模拟余额
      const mockBalance = (Math.random() * 10).toFixed(4);
      const mockUsdt = (Math.random() * 10000).toFixed(2);

      return {
        address: walletAddress.toLowerCase(),
        nativeBalance: `${mockBalance}`,
        usdtBalance: `${mockUsdt}`,
        chainId: 137, // Polygon
      };
    } catch (error: any) {
      throw new Error(`查询余额失败: ${error.message}`);
    }
  }

  /** 交易历史 */
  async walletTxHistory(walletAddress: string): Promise<
    Array<{
      txHash: string;
      from: string;
      to: string;
      value: string;
      timestamp: Date;
      status: 'success' | 'pending' | 'failed';
    }>
  > {
    // Mock 模式：返回模拟交易记录
    return [
      {
        txHash: `0x${Buffer.from(`tx-${Date.now()}-1`).toString('hex').slice(0, 64)}`,
        from: walletAddress,
        to: `0x${Buffer.from('recipient').toString('hex').slice(0, 40)}`,
        value: '0.1',
        timestamp: new Date(Date.now() - 3600000),
        status: 'success',
      },
      {
        txHash: `0x${Buffer.from(`tx-${Date.now()}-2`).toString('hex').slice(0, 64)}`,
        from: `0x${Buffer.from('sender').toString('hex').slice(0, 40)}`,
        to: walletAddress,
        value: '500',
        timestamp: new Date(Date.now() - 86400000),
        status: 'success',
      },
    ];
  }

  /** 别名方法：生成 nonce */
  async generateNonce(walletAddress: string) {
    return this.createNonce(walletAddress, 'login');
  }

  /** 别名方法：消费 nonce */
  async consumeNonceAlias(walletAddress: string, nonce: string) {
    return this.consumeNonce(walletAddress, nonce, 'login');
  }
}
