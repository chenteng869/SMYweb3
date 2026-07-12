import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { PrismaService } from '../../common/prisma.service';
import { RegistrationStatus } from './registration-status.enum';

// 允许的状态转换规则
const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  [RegistrationStatus.DRAFT]: [RegistrationStatus.SUBMITTED],
  [RegistrationStatus.SUBMITTED]: [RegistrationStatus.PENDING_REVIEW],
  [RegistrationStatus.PENDING_REVIEW]: [
    RegistrationStatus.INFO_REQUESTED,
    RegistrationStatus.APPROVED,
    RegistrationStatus.REJECTED,
  ],
  [RegistrationStatus.INFO_REQUESTED]: [RegistrationStatus.SUBMITTED],
  [RegistrationStatus.APPROVED]: [RegistrationStatus.ACTIVE],
  [RegistrationStatus.REJECTED]: [], // 终态
  [RegistrationStatus.ACTIVE]: [RegistrationStatus.CLOSED],
  [RegistrationStatus.CLOSED]: [], // 终态
};

@Injectable()
export class RegistrationFsmService {
  constructor(
    private prisma: PrismaService,
    private eventEmitter: EventEmitter2
  ) {}

  // ============================================================
  // 公共 API
  // ============================================================

  /** 检查是否允许从当前状态转换到目标状态 */
  canTransition(current: string, target: string): boolean {
    const allowed = ALLOWED_TRANSITIONS[current] || [];
    return allowed.includes(target);
  }

  /** 获取当前状态允许的所有目标状态 */
  getValidTransitions(currentStatus: string): string[] {
    return ALLOWED_TRANSITIONS[currentStatus] || [];
  }

  /** 判断某个状态是否为终态（不可再转换） */
  isTerminal(status: string): boolean {
    const transitions = ALLOWED_TRANSITIONS[status];
    return !transitions || transitions.length === 0;
  }

  /** 执行状态转换（核心方法） */
  async transition(
    registrationId: string,
    toStatus: string,
    operatorId: number,
    reason?: string
  ): Promise<{ from: string; to: string; registrationId: string }> {
    // 1. 查询当前注册记录
    const registration = await this.findRegistration(registrationId);
    if (!registration) throw new NotFoundException(`注册记录 #${registrationId} 不存在`);

    const fromStatus = registration.status;

    // 2. 检查转换合法性
    if (!this.canTransition(fromStatus, toStatus)) {
      const validTargets = this.getValidTransitions(fromStatus);
      throw new ForbiddenException(
        `FORBIDDEN_TRANSITION: ${fromStatus} → ${toStatus} 不允许。允许的目标: ${validTargets.join('/') || '(无，已为终态)'}`
      );
    }

    // 3. 更新状态
    await this.updateRegistrationStatus(registrationId, toStatus);

    // 4. 写入审计日志
    await this.writeStatusLog(
      registrationId,
      fromStatus,
      toStatus,
      operatorId,
      reason,
      this.detectRegistrationType(registration)
    );

    // 5. 触发后续动作
    if (toStatus === RegistrationStatus.APPROVED) {
      await this.handleApproved(registrationId);
    } else if (toStatus === RegistrationStatus.REJECTED) {
      await this.handleRejected(registrationId, reason);
    }

    return { from: fromStatus, to: toStatus, registrationId };
  }

  /** H5 海外申请提交：使用明确的表类型，避免不同注册表自增 id 冲突时更新错记录。 */
  async submitOverseasApplication(
    registrationId: number,
    operatorId: number
  ): Promise<{ from: string; to: string; registrationId: string }> {
    const record = await this.prisma.overseasRegistration.findUnique({
      where: { id: registrationId },
      select: { status: true },
    });
    if (!record) throw new NotFoundException(`海外注册记录 #${registrationId} 不存在`);
    if (record.status !== RegistrationStatus.DRAFT) {
      throw new ForbiddenException(`海外注册申请只有 DRAFT 状态可以提交，当前为 ${record.status}`);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.overseasRegistration.update({
        where: { id: registrationId },
        data: { status: RegistrationStatus.PENDING_REVIEW, progress: 10 },
      });
      await tx.companyRegistrationStatusLog.createMany({
        data: [
          {
            registrationId: String(registrationId),
            registrationType: 'overseas',
            fromStatus: RegistrationStatus.DRAFT,
            toStatus: RegistrationStatus.SUBMITTED,
            operatorId,
            operatorRole: 'user',
            reason: '用户提交海外公司注册申请',
          },
          {
            registrationId: String(registrationId),
            registrationType: 'overseas',
            fromStatus: RegistrationStatus.SUBMITTED,
            toStatus: RegistrationStatus.PENDING_REVIEW,
            operatorId,
            operatorRole: 'system',
            reason: '提交后自动进入待审核队列',
          },
        ],
      });
    });

    this.eventEmitter.emit('registration.submitted', {
      registrationId: String(registrationId),
      registrationType: 'overseas',
      operatorId,
      timestamp: new Date().toISOString(),
    });
    return {
      from: RegistrationStatus.DRAFT,
      to: RegistrationStatus.PENDING_REVIEW,
      registrationId: String(registrationId),
    };
  }

  /** 获取状态变更历史 */
  async getStatusHistory(registrationId: string): Promise<
    Array<{
      from: string;
      to: string;
      reason: string | null;
      operatorId: number | null;
      timestamp: Date;
    }>
  > {
    await this.findRegistrationOrThrow(registrationId);

    const logs = await this.prisma.companyRegistrationStatusLog.findMany({
      where: { registrationId },
      orderBy: { createdAt: 'asc' },
    });

    return logs.map((log) => ({
      from: log.fromStatus,
      to: log.toStatus,
      reason: log.reason,
      operatorId: log.operatorId,
      timestamp: log.createdAt,
    }));
  }

  // ============================================================
  // 私有方法
  // ============================================================

  private async findRegistration(id: string): Promise<{ status: string } | null> {
    const numId = Number(id);
    if (!numId) return null;

    // 尝试从多个表中查找
    try {
      const domestic = await this.prisma.domesticRegistration.findUnique({ where: { id: numId } });
      if (domestic) return { status: domestic.status };
    } catch {}

    try {
      const overseas = await this.prisma.overseasRegistration.findUnique({ where: { id: numId } });
      if (overseas) return { status: overseas.status };
    } catch {}

    try {
      const company = await this.prisma.company.findUnique({ where: { id: numId } });
      if (company) return { status: company.status };
    } catch {}

    return null;
  }

  private detectRegistrationType(registration: any): string {
    if ('companyName' in registration && 'legalPerson' in registration) return 'domestic';
    if ('country' in registration && 'registeredAgent' in registration) return 'overseas';
    return 'company';
  }

  private async findRegistrationOrThrow(id: string) {
    const reg = await this.findRegistration(id);
    if (!reg) throw new NotFoundException(`注册记录 #${id} 不存在`);
    return reg;
  }

  private async updateRegistrationStatus(id: string, newStatus: string) {
    const numId = Number(id);
    if (!numId) return;

    // 尝试更新各表
    try {
      await this.prisma.domesticRegistration.update({
        where: { id: numId },
        data: { status: newStatus },
      });
      return;
    } catch {}

    try {
      await this.prisma.overseasRegistration.update({
        where: { id: numId },
        data: { status: newStatus },
      });
      return;
    } catch {}

    try {
      await this.prisma.company.update({
        where: { id: numId },
        data: { status: newStatus },
      });
      return;
    } catch {}
  }

  private async writeStatusLog(
    registrationId: string,
    fromStatus: string,
    toStatus: string,
    operatorId: number,
    reason?: string,
    registrationType?: string
  ) {
    try {
      await this.prisma.companyRegistrationStatusLog.create({
        data: {
          registrationId,
          registrationType: registrationType || 'unknown',
          fromStatus,
          toStatus,
          reason,
          operatorId,
          operatorRole: 'admin',
        },
      });
    } catch (err) {
      console.warn(
        `[RegistrationFSM] 审计日志写入失败 (registrationId=${registrationId}):`,
        err instanceof Error ? err.message : String(err)
      );
    }
  }

  /** APPROVED 后续动作：通知用户、开通权限等 */
  private async handleApproved(registrationId: string) {
    this.eventEmitter.emit('registration.approved', {
      registrationId,
      timestamp: new Date().toISOString(),
    });
  }

  /** REJECTED 后续动作：通知用户 + 记录拒绝原因 */
  private async handleRejected(registrationId: string, reason?: string) {
    this.eventEmitter.emit('registration.rejected', {
      registrationId,
      reason,
      timestamp: new Date().toISOString(),
    });
  }
}
