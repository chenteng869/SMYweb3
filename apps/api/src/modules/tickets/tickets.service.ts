import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../common/prisma.service';
import { CreateTicketDto, TicketPriority, TicketCategory } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { QueryTicketDto } from './dto/query-ticket.dto';

@Injectable()
export class TicketsService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2
  ) {}

  // 优先级权重（用于排序）
  private static PRIORITY_WEIGHT: Record<string, number> = {
    [TicketPriority.P1]: 0,
    [TicketPriority.P2]: 1,
    [TicketPriority.P3]: 2,
    [TicketPriority.P4]: 3,
  };

  // ============================================================
  // CRUD 操作
  // ============================================================

  private normalizeStatus(status?: string) {
    return status ? String(status).toUpperCase() : status;
  }

  private normalizePriority(priority?: string) {
    return priority ? String(priority).toUpperCase() : priority;
  }

  private normalizeCategory(category?: string) {
    return category ? String(category).toLowerCase() : category;
  }

  async create(userId: number, dto: CreateTicketDto) {
    const ticket = await this.prisma.ticket.create({
      data: {
        userId: dto.userId || userId,
        title: dto.title,
        category:
          this.normalizeCategory((dto.category as string) || TicketCategory.GENERAL) ||
          TicketCategory.GENERAL,
        priority:
          this.normalizePriority((dto.priority as string) || TicketPriority.P3) ||
          TicketPriority.P3,
        status: 'OPEN',
      },
    });

    if (dto.description?.trim()) {
      await this.prisma.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          senderId: ticket.userId,
          senderRole: 'user',
          content: dto.description.trim(),
        },
      });
    }

    this.eventEmitter.emit('ticket.created', {
      ticketId: ticket.id,
      userId,
      title: ticket.title,
      priority: ticket.priority,
    });

    return ticket;
  }

  async findAll(query: QueryTicketDto, currentUserId?: number) {
    const { page = 1, pageSize = 20, status, category, priority, assigneeId, search } = query;

    const where: any = {};
    if (status) where.status = this.normalizeStatus(status);
    if (category) where.category = this.normalizeCategory(category);
    if (priority) where.priority = this.normalizePriority(priority);
    if (assigneeId) where.assigneeId = assigneeId;
    if (search) {
      where.OR = [{ title: { contains: search } }];
    }

    const [list, total] = await Promise.all([
      this.prisma.ticket.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
        include: {
          messages: {
            orderBy: { createdAt: 'desc' },
            take: 1,
          },
          _count: { select: { messages: true } },
        },
      }),
      this.prisma.ticket.count({ where }),
    ]);

    return {
      list,
      total,
      page,
      pageSize,
    };
  }

  async findOne(id: string) {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });
    if (!ticket) throw new NotFoundException(`工单 #${id} 不存在`);
    return ticket;
  }

  async update(id: string, dto: UpdateTicketDto, operatorId: number, isAdmin: boolean) {
    const ticket = await this.findOne(id);

    if (dto.status && !isAdmin && ticket.assigneeId !== operatorId) {
      throw new ForbiddenException('只有管理员或处理人才能更新状态');
    }

    const updateData: any = {};
    if (dto.title) updateData.title = dto.title;
    if (dto.status) updateData.status = this.normalizeStatus(dto.status);
    if (dto.category) updateData.category = this.normalizeCategory(dto.category);
    if (dto.priority) updateData.priority = this.normalizePriority(dto.priority);
    if (dto.assigneeId) updateData.assigneeId = dto.assigneeId;

    return this.prisma.ticket.update({
      where: { id },
      data: updateData,
    });
  }

  // ============================================================
  // 留言管理
  // ============================================================

  async addMessage(ticketId: string, senderId: number, dto: CreateMessageDto) {
    await this.findOne(ticketId);

    const message = await this.prisma.ticketMessage.create({
      data: {
        ticketId,
        senderId,
        senderRole: 'user',
        content: dto.content,
        attachments: dto.attachments ? JSON.stringify(dto.attachments) : null,
      },
    });

    await this.prisma.ticket.update({
      where: { id: ticketId },
      data: { updatedAt: new Date() },
    });

    return message;
  }

  async getMessages(ticketId: string, page: number = 1, pageSize: number = 20) {
    await this.findOne(ticketId);

    const [messages, total] = await Promise.all([
      this.prisma.ticketMessage.findMany({
        where: { ticketId },
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: { createdAt: 'asc' },
      }),
      this.prisma.ticketMessage.count({ where: { ticketId } }),
    ]);

    return {
      list: messages,
      total,
      page,
      pageSize,
    };
  }

  // ============================================================
  // 关闭工单（含满意度评分）
  // ============================================================

  async closeTicket(ticketId: string, satisfaction: number) {
    const ticket = await this.findOne(ticketId);

    if (ticket.status === 'CLOSED') {
      throw new BadRequestException(`工单 #${ticketId} 已关闭`);
    }

    if (satisfaction < 1 || satisfaction > 5) {
      throw new BadRequestException('满意度评分必须在 1-5 之间');
    }

    const now = new Date();
    const slaHours =
      Math.round(((now.getTime() - ticket.createdAt.getTime()) / (1000 * 60 * 60)) * 100) / 100;

    const updated = await this.prisma.ticket.update({
      where: { id: ticketId },
      data: {
        status: 'CLOSED',
        closedAt: now,
        satisfaction,
        updatedAt: now,
      },
    });

    return {
      ...updated,
      slaHours,
      slaSummary: slaHours <= 24 ? 'SLA 达标 (<=24h)' : `SLA 超时 (${slaHours}h)`,
    };
  }

  // ============================================================
  // 分配处理人
  // ============================================================

  async assignTicket(ticketId: string, assigneeId: number, operatorId: number) {
    const ticket = await this.findOne(ticketId);

    if (ticket.status === 'CLOSED') {
      throw new BadRequestException(`无法分配已关闭的工单 #${ticketId}`);
    }

    const updated = await this.prisma.ticket.update({
      where: { id: ticketId },
      data: {
        assigneeId,
        status: 'IN_PROGRESS',
        updatedAt: new Date(),
      },
    });

    this.eventEmitter.emit('ticket.assigned', {
      ticketId: ticket.id,
      ticketTitle: ticket.title,
      assigneeId,
      assignedBy: operatorId,
    });

    return updated;
  }

  async delete(id: string) {
    await this.findOne(id);
    await this.prisma.ticket.delete({ where: { id } });
    return { success: true, id };
  }
}
