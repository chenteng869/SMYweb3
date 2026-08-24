import { Injectable, Logger, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

/** 订单状态枚举 */
type OrderStatus =
  | 'new'
  | 'processing'
  | 'reviewing'
  | 'completed'
  | 'cancelled'
  | 'refund_requested'
  | 'refunding'
  | 'refunded';

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);

  /** 有效的状态转换映射 */
  private readonly validTransitions: Record<OrderStatus, OrderStatus[]> = {
    new: ['processing', 'cancelled'],
    processing: ['reviewing', 'completed', 'cancelled'],
    reviewing: ['completed', 'processing', 'cancelled'],
    completed: ['refund_requested'],
    cancelled: [],
    refund_requested: ['refunding', 'completed'], // 可取消退款
    refunding: ['refunded'],
    refunded: [],
  };

  constructor(private prisma: PrismaService) {}

  // ==================== 核心订单操作 ====================

  /**
   * 创建订单（自动生成 orderNo: ORD+时间戳+随机4位）
   */
  async createOrder(
    userId: number,
    dto: {
      title?: string;
      type?: string;
      amount?: number;
      description?: string;
      companyId?: number;
      attachments?: any;
    }
  ) {
    const timestamp = Date.now();
    const random4 = Math.floor(Math.random() * 10000)
      .toString()
      .padStart(4, '0');
    const orderNo = `ORD${timestamp}${random4}`;

    const data: any = {
      userId,
      orderNo,
      status: 'new',
      ...dto,
    };

    if (data.attachments && typeof data.attachments !== 'string') {
      data.attachments = JSON.stringify(data.attachments);
    }

    this.logger.log(`[createOrder] 创建订单 | orderNo=${orderNo} userId=${userId}`);
    return this.prisma.order.create({ data });
  }

  /**
   * 支付订单（调 payment service）
   */
  async payOrder(
    orderId: number,
    paymentData?: { paymentMethod?: string; transactionId?: string }
  ) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('订单不存在');

    if (order.status !== 'new' && order.status !== 'processing') {
      throw new BadRequestException(`当前状态 ${order.status} 不允许支付`);
    }

    this.logger.log(`[payOrder] 支付订单 | orderId=${orderId}`);
    return this.updateStatus(
      orderId,
      'processing',
      undefined,
      `支付方式: ${paymentData?.paymentMethod || 'default'}`
    );
  }

  /**
   * 发货（物流单号/快递公司）
   */
  async shipOrder(
    orderId: number,
    trackingInfo: { trackingNo: string; carrier: string; notes?: string }
  ) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('订单不存在');
    if (order.status !== 'processing') {
      throw new BadRequestException('只有处理中的订单才能发货');
    }

    this.logger.log(`[shipOrder] 发货 | orderId=${orderId} trackingNo=${trackingInfo.trackingNo}`);

    return this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'reviewing',
        notes: JSON.stringify({
          trackingNo: trackingInfo.trackingNo,
          carrier: trackingInfo.carrier,
          shippedAt: new Date().toISOString(),
          notes: trackingInfo.notes,
        }),
      },
    });
  }

  /**
   * 申请退款
   */
  async requestRefund(orderId: number, reason: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('订单不存在');
    if (order.status !== 'completed') {
      throw new BadRequestException('只有已完成的订单才能申请退款');
    }

    this.logger.log(`[requestRefund] 申请退款 | orderId=${orderId} reason=${reason}`);

    return this.updateStatus(orderId, 'refund_requested', undefined, `退款原因: ${reason}`);
  }

  /**
   * 处理退款
   */
  async processRefund(orderId: number, approve: boolean, amount?: number) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('订单不存在');
    if (order.status !== 'refund_requested') {
      throw new BadRequestException('当前订单不在待退款状态');
    }

    if (approve) {
      this.logger.log(
        `[processRefund] 批准退款 | orderId=${orderId} amount=${amount || order.amount}`
      );
      return this.updateStatus(
        orderId,
        'refunding',
        undefined,
        `退款金额: ${amount || order.amount}`
      );
    } else {
      this.logger.log(`[processRefund] 拒绝退款 | orderId=${orderId}`);
      return this.updateStatus(orderId, 'completed', undefined, '退款申请已拒绝，订单恢复完成状态');
    }
  }

  /**
   * 取消订单
   */
  async cancelOrder(orderId: number, reason?: string) {
    const order = await this.prisma.order.findUnique({ where: { id: orderId } });
    if (!order) throw new NotFoundException('订单不存在');

    if (!this.validTransitions[order.status as OrderStatus]?.includes('cancelled')) {
      throw new BadRequestException(`当前状态 ${order.status} 不允许取消`);
    }

    this.logger.log(`[cancelOrder] 取消订单 | orderId=${orderId} reason=${reason}`);
    return this.updateStatus(orderId, 'cancelled', undefined, reason || '用户取消');
  }

  /**
   * 更新进度
   */
  async updateProgress(orderId: number, progress: number, notes?: string) {
    if (progress < 0 || progress > 100) {
      throw new BadRequestException('进度必须在 0-100 之间');
    }

    this.logger.log(`[updateProgress] 更新进度 | orderId=${orderId} progress=${progress}%`);
    return this.prisma.order.update({
      where: { id: orderId },
      data: { progress, notes: notes || undefined },
    });
  }

  /**
   * 订单操作时间线
   */
  async orderTimeline(orderId: number) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: { user: { select: { id: true, name: true, email: true } }, company: true },
    });

    if (!order) throw new NotFoundException('订单不存在');

    // 从 notes 字段解析时间线（简化实现）
    const timeline = [
      {
        action: '创建订单',
        time: order.createdAt,
        status: 'new',
        detail: `订单号: ${order.orderNo}`,
      },
    ];

    if (order.updatedAt > order.createdAt) {
      timeline.push({
        action: '最后更新',
        time: order.updatedAt,
        status: order.status,
        detail: order.notes || '',
      });
    }

    if (order.completedAt) {
      timeline.push({
        action: '完成',
        time: order.completedAt,
        status: 'completed',
        detail: '订单已完成',
      });
    }

    return { order, timeline };
  }

  /**
   * 用户订单列表（分页+筛选）
   */
  async userOrders(userId: number, query: any) {
    const { page = 1, pageSize = 20, status, type, search } = query;
    const where: any = { userId };
    if (status) where.status = status;
    if (type) where.type = type;
    if (search) where.OR = [{ orderNo: { contains: search } }, { title: { contains: search } }];

    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.order.count({ where }),
    ]);

    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  // ==================== 原有方法保持兼容 ====================

  async list(query: any) {
    const { page = 1, pageSize = 20, status, type, search, assignedTo, userId } = query;
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (assignedTo) where.assignedTo = assignedTo;
    if (userId) where.userId = Number(userId);
    if (search) where.OR = [{ orderNo: { contains: search } }, { title: { contains: search } }];
    const [data, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              phone: true,
              avatar: true,
              kycStatus: true,
            },
          },
          company: true,
        },
      }),
      this.prisma.order.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async detail(id: number) {
    return this.prisma.order.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatar: true,
            kycStatus: true,
          },
        },
        company: true,
      },
    });
  }

  async create(data: any) {
    if (!data.orderNo)
      data.orderNo = `WO-${new Date().getFullYear()}-${String(Date.now()).slice(-6)}`;
    if (data.attachments && typeof data.attachments !== 'string')
      data.attachments = JSON.stringify(data.attachments);
    return this.prisma.order.create({ data });
  }

  async update(id: number, data: any) {
    return this.prisma.order.update({ where: { id }, data });
  }

  async updateStatus(id: number, status: string, progress?: number, notes?: string) {
    // 验证状态转换合法性
    const currentOrder = await this.prisma.order.findUnique({ where: { id } });
    if (!currentOrder) throw new NotFoundException('订单不存在');

    const currentStatus = currentOrder.status as OrderStatus;
    const targetStatus = status as OrderStatus;

    if (!this.validTransitions[currentStatus]?.includes(targetStatus)) {
      this.logger.warn(`[updateStatus] ⚠️ 非法状态转换 | ${currentStatus} → ${targetStatus}`);
      throw new BadRequestException(`不允许的状态转换: ${currentStatus} → ${targetStatus}`);
    }

    this.logger.log(`[updateStatus] 状态变更 | orderId=${id} ${currentStatus} → ${targetStatus}`);
    return this.prisma.order.update({
      where: { id },
      data: {
        status,
        progress: progress !== undefined ? progress : undefined,
        notes: notes !== undefined ? notes : undefined,
        completedAt: status === 'completed' ? new Date() : undefined,
      },
    });
  }

  async delete(id: number) {
    return this.prisma.order.delete({ where: { id } });
  }

  async stats() {
    const [total, newCount, processing, completed, byType, totalRevenue] = await Promise.all([
      this.prisma.order.count(),
      this.prisma.order.count({ where: { status: 'new' } }),
      this.prisma.order.count({ where: { status: 'processing' } }),
      this.prisma.order.count({ where: { status: 'completed' } }),
      this.prisma.order.groupBy({ by: ['type'], _count: { _all: true } }),
      this.prisma.order.aggregate({ where: { status: 'completed' }, _sum: { amount: true } }),
    ]);
    return {
      total,
      newCount,
      processing,
      completed,
      totalRevenue: totalRevenue._sum.amount || 0,
      byType: byType.reduce((a: any, x: any) => ({ ...a, [x.type]: x._count._all }), {}),
    };
  }
}
