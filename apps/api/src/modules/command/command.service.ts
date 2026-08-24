import { Injectable } from '@nestjs/common';
import { NotificationsService } from '../notifications/notifications.service';
import { AuditService } from '../../common/audit.service';
import { ResolveAlertDto } from './dto/resolve-alert.dto';

/**
 * 告警严重等级 — 与 Notification.type 字段对齐
 */
const ALERT_TYPES = ['warning', 'error'] as const;
type AlertSeverity = (typeof ALERT_TYPES)[number];

/**
 * 指挥台告警服务（最小可用版）
 *
 * 实现方式：复用现有 Notification 表（type in ['warning', 'error']），
 * 通过 audit_log 记录"处理"动作（operatorId + note）。
 * 不新增数据表，避免 Prisma migration。
 */
@Injectable()
export class CommandService {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * 分页列出告警
   * @param query.page       页码（从 1 开始）
   * @param query.pageSize   每页条数（默认 20，最大 100）
   * @param query.severity   可选，按严重等级过滤（warning | error）
   * @param query.acknowledged 可选，按已读状态过滤（true | false）
   */
  async list(query: {
    page?: number | string;
    pageSize?: number | string;
    severity?: string;
    acknowledged?: string;
  }) {
    const page = Number(query.page) || 1;
    const pageSize = Math.min(Number(query.pageSize) || 20, 100);
    const where: Record<string, unknown> = {};

    if (query.severity && (ALERT_TYPES as readonly string[]).includes(query.severity)) {
      where.type = query.severity;
    } else {
      where.type = { in: ALERT_TYPES as unknown as string[] };
    }
    if (query.acknowledged !== undefined) {
      // acknowledged 类型为 string，统一按 'true'/'false' 字符串解析
      where.read = query.acknowledged === 'true';
    }

    return this.notifications.list({ page, pageSize, ...where });
  }

  /** 未读告警计数（指挥台头部徽标用） */
  async unreadCount() {
    const result = await this.notifications.list({
      page: 1,
      pageSize: 1,
      type: { in: ALERT_TYPES as unknown as string[] },
      read: false,
    });
    return { count: result.total };
  }

  /** 认领告警（标记为已读） */
  async acknowledge(id: number, operatorId: number | null) {
    return this.notifications.markRead(id);
  }

  /**
   * 处理告警（标记已读 + 写审计）
   *
   * 由于 Notification 表无 resolved_* 字段，"已处理"语义通过
   * audit_log 体现：action=resolve_alert, actor=operatorId, payload={alertId, note}。
   */
  async resolve(
    id: number,
    operatorId: number | null,
    body: ResolveAlertDto,
    request?: unknown,
  ) {
    const r = await this.notifications.markRead(id);
    if (this.audit && operatorId != null) {
      await this.audit.log(
        request as any,
        operatorId,
        'resolve_alert',
        'command_alerts',
        String(id),
        { alertId: id, note: body.note ?? null },
      );
    }
    return r;
  }
}
