import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { SanctionsListService } from '../kyc/aml/sanctions-list.service';

@Injectable()
export class LegalService {
  constructor(
    private prisma: PrismaService,
    private sanctionsList: SanctionsListService
  ) {}

  // Compliance
  async listCompliance(query: any) {
    const { search, countryCode, category } = query;
    const where: any = {};
    if (search)
      where.OR = [{ requirement: { contains: search } }, { country: { contains: search } }];
    if (countryCode) where.countryCode = countryCode;
    if (category) where.category = category;
    return this.prisma.legalCompliance.findMany({ where, orderBy: { countryCode: 'asc' } });
  }

  async createCompliance(data: any) {
    return this.prisma.legalCompliance.create({ data });
  }

  async updateCompliance(id: number, data: any) {
    return this.prisma.legalCompliance.update({ where: { id }, data });
  }

  async deleteCompliance(id: number) {
    return this.prisma.legalCompliance.delete({ where: { id } });
  }

  // ==================== h5-app：国家合规目录 ====================
  // 直接复用 LegalCompliance 表（country/countryCode/category/requirement/...），
  // 按 countryCode 分组即可得到「国家目录」，不需要新建表。

  /** 表为空时补一批基础种子数据（没有正式 seed 脚本覆盖这张表，这里懒加载兜底） */
  private async ensureComplianceSeed() {
    const count = await this.prisma.legalCompliance.count();
    if (count > 0) return;
    const seed = [
      {
        country: '萨摩亚',
        countryCode: 'WS',
        category: 'KYC',
        requirement: '董事/股东身份核实',
        description: '公司注册时需提交董事和股东的身份证明文件',
        status: 'required',
      },
      {
        country: '萨摩亚',
        countryCode: 'WS',
        category: 'Tax',
        requirement: 'SPV 免税结构申报',
        description: 'SPV 架构公司每年需提交年度申报，享受 0 企业所得税',
        status: 'required',
      },
      {
        country: '香港',
        countryCode: 'HK',
        category: 'KYC',
        requirement: '实名开户认证',
        description: '银行开户需提供实名视频认证及地址证明',
        status: 'required',
      },
      {
        country: '香港',
        countryCode: 'HK',
        category: 'Tax',
        requirement: '利得税年度申报',
        description: '香港公司需每年提交利得税报税表，税率 8.25%-16.5%',
        status: 'required',
      },
      {
        country: '新加坡',
        countryCode: 'SG',
        category: 'AML',
        requirement: '反洗钱尽职调查',
        description: '金融相关业务需完成 AML/CFT 尽职调查',
        status: 'required',
      },
      {
        country: '英属维尔京群岛',
        countryCode: 'VG',
        category: 'KYC',
        requirement: 'BOSS 系统受益人登记',
        description: '需在 BVI BOSS 系统登记实际受益人信息',
        status: 'required',
      },
      {
        country: '开曼群岛',
        countryCode: 'KY',
        category: 'Data',
        requirement: '数据保护合规',
        description: '涉及个人数据处理需符合开曼数据保护法',
        status: 'recommended',
      },
      {
        country: '美国',
        countryCode: 'US',
        category: 'Tax',
        requirement: 'FATCA 申报',
        description: '涉及美籍人士需完成 FATCA 合规申报',
        status: 'required',
      },
    ];
    await this.prisma.legalCompliance.createMany({ data: seed });
  }

  async countries() {
    await this.ensureComplianceSeed();
    const rows = await this.prisma.legalCompliance.findMany({ orderBy: { country: 'asc' } });
    const map = new Map<string, any[]>();
    for (const r of rows) {
      if (!map.has(r.countryCode)) map.set(r.countryCode, []);
      map.get(r.countryCode)!.push(r);
    }
    return Array.from(map.entries()).map(([countryCode, items]) => ({
      countryCode,
      country: items[0].country,
      requirementCount: items.length,
    }));
  }

  async countryDetail(countryCode: string) {
    await this.ensureComplianceSeed();
    return this.prisma.legalCompliance.findMany({
      where: { countryCode },
      orderBy: { category: 'asc' },
    });
  }

  // ==================== h5-app：制裁筛查（真实数据源：OFAC SDN + UN Consolidated）====================
  // 复用 kyc/aml/sanctions-list.service.ts 的本地同步名单，跟 KYC 流程的 AML 筛查
  // 是同一套数据、同一套匹配逻辑，不再是关键词占位。
  async screenSanctions(userId: number, name: string) {
    const matches = await this.sanctionsList.matchName(name);
    const result = {
      name,
      riskLevel: matches.length > 0 ? 'high' : 'low',
      matched: matches.length > 0,
      matchedEntities: matches.map((m) => ({
        source: m.source,
        name: m.name,
        program: m.program,
        similarity: m.similarity,
      })),
      screenedAt: new Date().toISOString(),
      source: 'ofac-sdn+un-consolidated',
    };
    // 复用 Contract 表存不合适，用 AuditLog 做筛查记录（userId/userType 现在可以正常关联终端用户了）
    try {
      await this.prisma.auditLog.create({
        data: {
          userId,
          userType: 'user',
          action: 'sanctions_screen',
          module: 'legal',
          status: 'success',
          detail: JSON.stringify(result),
        },
      });
    } catch {
      // 记录失败不影响筛查结果返回
    }
    return result;
  }

  async screenHistory(userId: number) {
    const rows = await this.prisma.auditLog.findMany({
      where: { action: 'sanctions_screen', module: 'legal', userId, userType: 'user' },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return rows.map((r) => {
      try {
        return { id: r.id, time: r.createdAt, ...JSON.parse(r.detail || '{}') };
      } catch {
        return { id: r.id, time: r.createdAt };
      }
    });
  }

  // ==================== h5-app：合同生成（简化版）====================
  // 没有真实的合同生成引擎，用固定模板拼接文案，写进 Contract.content，
  // 复用现有 Contract 模型，aiGenerated 标记为 true。

  async generateContract(
    userId: number,
    data: { type: string; partyName: string; scope?: string }
  ) {
    const { type, partyName, scope } = data;
    const typeLabel: Record<string, string> = {
      service: '服务协议',
      employment: '劳动合同',
      nda: '保密协议',
      share: '股权协议',
    };
    const label = typeLabel[type] || '通用协议';
    const content = `《${label}》\n\n甲方：WOPC 创业家平台\n乙方：${partyName}\n\n本协议基于双方真实意愿签订，约定事项如下：\n${scope || '（待补充具体条款）'}\n\n本协议自双方签署之日起生效。`;

    return this.prisma.contract.create({
      data: {
        userId,
        name: `${label} - ${partyName}`,
        type,
        parties: JSON.stringify(['WOPC 创业家平台', partyName]),
        content,
        status: 'draft',
        aiGenerated: true,
      },
    });
  }

  async myContractHistory(userId: number) {
    return this.prisma.contract.findMany({ where: { userId }, orderBy: { createdAt: 'desc' } });
  }

  // Contracts
  async listContracts(query: any) {
    const { page = 1, pageSize = 20, status, type, search } = query;
    const where: any = {};
    if (status) where.status = status;
    if (type) where.type = type;
    if (search) where.OR = [{ name: { contains: search } }];
    const [data, total] = await Promise.all([
      this.prisma.contract.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { user: true },
      }),
      this.prisma.contract.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async createContract(data: any) {
    if (data.parties && typeof data.parties !== 'string')
      data.parties = JSON.stringify(data.parties);
    return this.prisma.contract.create({ data });
  }

  async updateContract(id: number, data: any) {
    return this.prisma.contract.update({ where: { id }, data });
  }

  async deleteContract(id: number) {
    return this.prisma.contract.delete({ where: { id } });
  }

  // Alerts (使用内存存储，LegalAlert模型暂未迁移到数据库)
  private alerts: any[] = [
    {
      id: 1,
      title: '数据隐私合规风险',
      severity: 'high',
      status: 'open',
      riskType: 'privacy',
      description: '用户数据处理需符合GDPR要求',
      actions: '["审查数据流","更新隐私政策"]',
      discoveredAt: new Date('2026-05-01'),
      createdAt: new Date('2026-05-01'),
    },
    {
      id: 2,
      title: '税务申报截止提醒',
      severity: 'medium',
      status: 'open',
      riskType: 'tax',
      description: 'Q2税务申报即将到期',
      actions: '["准备报表","提交申报"]',
      discoveredAt: new Date('2026-06-10'),
      createdAt: new Date('2026-06-10'),
    },
    {
      id: 3,
      title: '公司年检到期',
      severity: 'low',
      status: 'resolved',
      riskType: 'compliance',
      description: '香港公司年检需在6月完成',
      actions: '["提交年检材料"]',
      discoveredAt: new Date('2026-04-15'),
      createdAt: new Date('2026-04-15'),
    },
  ];
  private nextAlertId = 4;

  async listAlerts(query: any) {
    const { page = 1, pageSize = 20, severity, status, riskType } = query;
    let filtered = [...this.alerts];
    if (severity) filtered = filtered.filter((a: any) => a.severity === severity);
    if (status) filtered = filtered.filter((a: any) => a.status === status);
    if (riskType) filtered = filtered.filter((a: any) => a.riskType === riskType);
    const total = filtered.length;
    const data = filtered.slice(
      (Number(page) - 1) * Number(pageSize),
      Number(page) * Number(pageSize)
    );
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async createAlert(data: any) {
    if (data.actions && typeof data.actions !== 'string')
      data.actions = JSON.stringify(data.actions);
    const newAlert = {
      id: this.nextAlertId++,
      ...data,
      status: data.status || 'open',
      discoveredAt: data.discoveredAt || new Date(),
      createdAt: new Date(),
    };
    this.alerts.unshift(newAlert);
    return newAlert;
  }

  async updateAlert(id: number, data: any) {
    if (data.actions && typeof data.actions !== 'string')
      data.actions = JSON.stringify(data.actions);
    const idx = this.alerts.findIndex((a: any) => a.id === id);
    if (idx === -1) throw new Error('Alert not found');
    this.alerts[idx] = { ...this.alerts[idx], ...data, updatedAt: new Date() };
    return this.alerts[idx];
  }
}
