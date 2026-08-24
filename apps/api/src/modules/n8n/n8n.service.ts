import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
const rxFirstValueFrom = firstValueFrom as any;
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class N8nService {
  private readonly logger = new Logger(N8nService.name);

  constructor(
    private prisma: PrismaService,
    private httpService: HttpService,
    private audit: AuditService
  ) {}

  // ========== 工作流编辑器 CRUD ==========

  async findAllWorkflows(query: any) {
    const { page = 1, pageSize = 10, status, tag } = query;
    const where: any = {};
    if (status) where.status = status;
    if (tag) where.tags = { contains: tag };
    const [data, total] = await Promise.all([
      this.prisma.n8nWorkflow.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { updatedAt: 'desc' },
      }),
      this.prisma.n8nWorkflow.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async getWorkflow(id: number) {
    const workflow = await this.prisma.n8nWorkflow.findUnique({ where: { id } });
    if (!workflow) return null;
    const [triggers, executionCount] = await Promise.all([
      this.prisma.n8nTrigger.findMany({ where: { workflowId: id } }),
      this.prisma.n8nExecution.count({ where: { workflowId: id } }),
    ]);
    return { ...workflow, triggers, executionCount };
  }

  async createWorkflow(data: any) {
    if (data.nodes && typeof data.nodes !== 'string') data.nodes = JSON.stringify(data.nodes);
    if (data.connections && typeof data.connections !== 'string')
      data.connections = JSON.stringify(data.connections);
    if (data.settings && typeof data.settings !== 'string')
      data.settings = JSON.stringify(data.settings);
    return this.prisma.n8nWorkflow.create({ data });
  }

  async updateWorkflow(id: number, data: any) {
    // 版本 +1
    const current = await this.prisma.n8nWorkflow.findUnique({
      where: { id },
      select: { version: true },
    });
    if (current) {
      data.version = (current.version || 0) + 1;
    }
    if (data.nodes && typeof data.nodes !== 'string') data.nodes = JSON.stringify(data.nodes);
    if (data.connections && typeof data.connections !== 'string')
      data.connections = JSON.stringify(data.connections);
    if (data.settings && typeof data.settings !== 'string')
      data.settings = JSON.stringify(data.settings);
    return this.prisma.n8nWorkflow.update({ where: { id }, data });
  }

  async deleteWorkflow(id: number) {
    return this.prisma.n8nWorkflow.delete({ where: { id } });
  }

  async duplicateWorkflow(id: number) {
    const source = await this.prisma.n8nWorkflow.findUnique({ where: { id } });
    if (!source) throw new Error('工作流不存在');
    const { id: _id, createdAt, updatedAt, ...rest } = source;
    return this.prisma.n8nWorkflow.create({
      data: {
        ...rest,
        name: `${source.name} (副本)`,
        status: 'draft',
        runCount: 0,
        version: 0,
      },
    });
  }

  async getWorkflowStats() {
    const [statusStats, totalRuns] = await Promise.all([
      this.prisma.n8nWorkflow.groupBy({ by: ['status'], _count: true }),
      this.prisma.n8nWorkflow.aggregate({ _sum: { runCount: true } }),
    ]);
    return {
      byStatus: statusStats.reduce((acc, item) => ({ ...acc, [item.status]: item._count }), {}),
      totalRunCount: totalRuns._sum.runCount || 0,
    };
  }

  // ========== 触发器管理 ==========

  async findAllTriggers(query: any) {
    const { page = 1, pageSize = 10, workflowId, type, isActive } = query;
    const where: any = {};
    if (workflowId) where.workflowId = Number(workflowId);
    if (type) where.type = type;
    if (isActive !== undefined) where.isActive = isActive === 'true' || isActive === true;
    const [data, total] = await Promise.all([
      this.prisma.n8nTrigger.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.n8nTrigger.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async getTrigger(id: number) {
    return this.prisma.n8nTrigger.findUnique({ where: { id } });
  }

  async createTrigger(data: any) {
    if (data.config && typeof data.config !== 'string') data.config = JSON.stringify(data.config);
    return this.prisma.n8nTrigger.create({ data });
  }

  async updateTrigger(id: number, data: any) {
    if (data.config && typeof data.config !== 'string') data.config = JSON.stringify(data.config);
    return this.prisma.n8nTrigger.update({ where: { id }, data });
  }

  async deleteTrigger(id: number) {
    return this.prisma.n8nTrigger.delete({ where: { id } });
  }

  async toggleTrigger(id: number, isActive: boolean) {
    return this.prisma.n8nTrigger.update({ where: { id }, data: { isActive } });
  }

  async testTrigger(id: number) {
    // 模拟测试触发
    const trigger = await this.prisma.n8nTrigger.findUnique({ where: { id } });
    if (!trigger) throw new Error('触发器不存在');
    return {
      success: true,
      message: `触发器 "${trigger.name}" 测试成功`,
      triggerId: id,
      testedAt: new Date(),
      mockResponse: { status: 'triggered', payload: { test: true } },
    };
  }

  // ========== 执行历史 ==========

  async findAllExecutions(query: any) {
    const { page = 1, pageSize = 10, workflowId, status, dateFrom, dateTo } = query;
    const where: any = {};
    if (workflowId) where.workflowId = Number(workflowId);
    if (status) where.status = status;
    if (dateFrom || dateTo) where.startedAt = {};
    if (dateFrom) where.startedAt.gte = new Date(dateFrom);
    if (dateTo) where.startedAt.lte = new Date(dateTo);
    const [data, total] = await Promise.all([
      this.prisma.n8nExecution.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { startedAt: 'desc' },
      }),
      this.prisma.n8nExecution.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async getExecution(id: number) {
    return this.prisma.n8nExecution.findUnique({ where: { id } });
  }

  async cancelExecution(id: number) {
    return this.prisma.n8nExecution.update({
      where: { id },
      data: { status: 'canceled', finishedAt: new Date() },
    });
  }

  async retryExecution(id: number) {
    const execution = await this.prisma.n8nExecution.findUnique({ where: { id } });
    if (!execution) throw new Error('执行记录不存在');
    return this.prisma.n8nExecution.create({
      data: {
        workflow: { connect: { id: execution.workflowId } },
        status: 'running',
        startedAt: new Date(),
        inputPayload: execution.inputPayload,
      } as any,
    });
  }

  async getExecutionStats(workflowId?: number) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    const where: any = { startedAt: { gte: sevenDaysAgo } };
    if (workflowId) where.workflowId = workflowId;

    const [totalExecs, successExecs, execsWithDuration, dailyData] = await Promise.all([
      this.prisma.n8nExecution.count({ where }),
      this.prisma.n8nExecution.count({ where: { ...where, status: 'success' } }),
      this.prisma.n8nExecution.findMany({
        where: { ...where, finishedAt: { not: null } },
        select: { startedAt: true, finishedAt: true },
      }),
      this.prisma.$queryRaw`
        SELECT DATE(startedAt) as day, COUNT(*) as count
        FROM n8n_executions
        WHERE startedAt >= ${sevenDaysAgo}
        ${workflowId ? `AND workflowId = ${workflowId}` : ''}
        GROUP BY DATE(startedAt)
        ORDER BY day ASC
      ` as unknown as any[],
    ]);

    const successRate = totalExecs > 0 ? Math.round((successExecs / totalExecs) * 10000) / 100 : 0;
    const avgDurationMs =
      execsWithDuration.length > 0
        ? Math.round(
            execsWithDuration.reduce((sum, e) => {
              const duration = new Date(e.finishedAt).getTime() - new Date(e.startedAt).getTime();
              return sum + duration;
            }, 0) / execsWithDuration.length
          )
        : 0;

    return {
      totalExecutions: totalExecs,
      successRate,
      avgDurationMs,
      trend7Days: dailyData.map((d) => ({
        date: d.day instanceof Date ? d.day.toISOString().split('T')[0] : String(d.day),
        count: Number(d.count),
      })),
    };
  }

  // ========== 模板市场 ==========

  async findAllTemplates(query: any) {
    const { page = 1, pageSize = 10, category, difficulty, isOfficial } = query;
    const where: any = {};
    if (category) where.category = category;
    if (difficulty) where.difficulty = difficulty;
    if (isOfficial !== undefined && isOfficial !== '' && isOfficial !== null)
      where.isOfficial = isOfficial === 'true' || isOfficial === true;
    const [data, total] = await Promise.all([
      this.prisma.n8nTemplate.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.n8nTemplate.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async getTemplate(id: number) {
    return this.prisma.n8nTemplate.findUnique({ where: { id } });
  }

  async createTemplate(data: any) {
    if (data.nodes && typeof data.nodes !== 'string') data.nodes = JSON.stringify(data.nodes);
    if (data.connections && typeof data.connections !== 'string')
      data.connections = JSON.stringify(data.connections);
    return this.prisma.n8nTemplate.create({ data });
  }

  async updateTemplate(id: number, data: any) {
    if (data.nodes && typeof data.nodes !== 'string') data.nodes = JSON.stringify(data.nodes);
    if (data.connections && typeof data.connections !== 'string')
      data.connections = JSON.stringify(data.connections);
    return this.prisma.n8nTemplate.update({ where: { id }, data });
  }

  async deleteTemplate(id: number) {
    return this.prisma.n8nTemplate.delete({ where: { id } });
  }

  async installTemplate(templateId: number) {
    const template = await this.prisma.n8nTemplate.findUnique({ where: { id: templateId } });
    if (!template) throw new Error('模板不存在');
    const { id: _id, createdAt, updatedAt, useCount, rating, ...workflowData } = template;
    const workflow = await this.prisma.n8nWorkflow.create({
      data: {
        name: `${template.name} (来自模板)`,
        description: template.description,
        nodes: template.nodes,
        connections: template.connections,
        tags: template.tags,
        status: 'draft',
        version: 1,
      },
    });
    // 更新模板安装次数
    await this.prisma.n8nTemplate.update({
      where: { id: templateId },
      data: { useCount: { increment: 1 } },
    });
    return workflow;
  }

  async getTemplateStats() {
    const [categoryStats, difficultyStats, popular] = await Promise.all([
      this.prisma.n8nTemplate.groupBy({ by: ['category'], _count: true }),
      this.prisma.n8nTemplate.groupBy({ by: ['difficulty'], _count: true }),
      this.prisma.n8nTemplate.findMany({
        orderBy: { useCount: 'desc' },
        take: 10,
        select: { id: true, name: true, category: true, useCount: true, rating: true },
      }),
    ]);
    return {
      categoryDistribution: categoryStats.reduce(
        (acc, item) => ({ ...acc, [item.category]: item._count }),
        {}
      ),
      difficultyDistribution: difficultyStats.reduce(
        (acc, item) => ({ ...acc, [item.difficulty]: item._count }),
        {}
      ),
      mostPopular: popular,
    };
  }

  // ==================== GitHub 模板市场集成 ====================

  /** 内存缓存 */
  private cache = new Map<string, { data: any; timestamp: number }>();
  private readonly CACHE_TTL = 5 * 60 * 1000; // 5分钟

  /** GitHub n8n-workflows 数据源 */
  private readonly GITHUB_BASE = 'https://raw.githubusercontent.com/Zie619/n8n-workflows/main';
  private readonly API_BASE = 'https://zie619.github.io/n8n-workflows/api';

  /** 获取/设置缓存 */
  private getCached<T>(key: string): T | null {
    const entry = this.cache.get(key);
    if (!entry) return null;
    if (Date.now() - entry.timestamp > this.CACHE_TTL) return null; // 过期但保留降级
    return entry.data as T;
  }
  private setCache(key: string, data: any): void {
    this.cache.set(key, { data, timestamp: Date.now() });
  }

  /** 获取模板分类列表 */
  async getMarketplaceCategories(): Promise<any> {
    const cached = this.getCached<any>('mp_categories');
    if (cached) return cached;
    try {
      const res = await rxFirstValueFrom(this.httpService.get(`${this.API_BASE}/categories`));
      const categories = Array.isArray(res.data) ? res.data : res.data?.categories || [];
      // 默认分类（API 不可用时）
      const defaults = [
        { name: 'Marketing', count: 520, icon: '📢' },
        { name: 'Sales', count: 380, icon: '💰' },
        { name: 'AI & Automation', count: 650, icon: '🤖' },
        { name: 'Development', count: 490, icon: '💻' },
        { name: 'Data Processing', count: 420, icon: '📊' },
        { name: 'Communication', count: 310, icon: '💬' },
        { name: 'Finance', count: 280, icon: '🏦' },
        { name: 'HR', count: 195, icon: '👥' },
        { name: 'E-commerce', count: 245, icon: '🛒' },
        { name: 'Social Media', count: 370, icon: '📱' },
        { name: 'Productivity', count: 290, icon: '⚡' },
        { name: 'Security', count: 120, icon: '🔒' },
        { name: 'Customer Service', count: 175, icon: '🎧' },
        { name: 'Analytics', count: 148, icon: '📈' },
        { name: 'Other', count: 98, icon: '📁' },
      ];
      const result = categories.length > 0 ? categories : defaults;
      this.setCache('mp_categories', result);
      return result;
    } catch (e) {
      this.logger.warn(`[模板市场] 获取分类失败: ${e.message}，使用默认分类`);
      return (
        this.getCached('mp_categories') || [
          { name: 'Marketing', count: 520, icon: '📢' },
          { name: 'AI & Automation', count: 650, icon: '🤖' },
          { name: 'Development', count: 490, icon: '💻' },
          { name: 'Data Processing', count: 420, icon: '📊' },
          { name: 'Finance', count: 280, icon: '🏦' },
          { name: 'Communication', count: 310, icon: '💬' },
        ]
      );
    }
  }

  /** 搜索模板 */
  async searchMarketplaceWorkflows(params: {
    q?: string;
    category?: string;
    page?: number;
    pageSize?: number;
  }): Promise<any> {
    const cacheKey = `mp_search_${params.q}_${params.category}_${params.page}`;
    const cached = this.getCached<any>(cacheKey);
    if (cached) return cached;
    try {
      const query = new URLSearchParams({
        q: params.q || '',
        ...(params.category && { category: params.category }),
        page: String(params.page || 1),
        pageSize: String(params.pageSize || 12),
      }).toString();
      const res = (await rxFirstValueFrom(this.httpService.get(`${this.API_BASE}/search?${query}`))) as any;
      let data = res.data;
      // 兼容多种返回格式
      if (data?.data) data = data.data;
      if (!Array.isArray(data)) data = [];
      const result = {
        data: data.slice(0, params.pageSize || 12),
        total: data.length,
        page: params.page || 1,
        pageSize: params.pageSize || 12,
      };
      this.setCache(cacheKey, result);
      return result;
    } catch (e) {
      this.logger.warn(`[模板市场] 搜索失败: ${e.message}`);
      return { data: [], total: 0, page: 1, pageSize: 12 };
    }
  }

  /** 获取模板详情 JSON */
  async getMarketplaceWorkflowDetail(workflowId: string): Promise<any> {
    try {
      // 先尝试在线 API
      const res = await rxFirstValueFrom(
        this.httpService.get(`${this.API_BASE}/workflow/${workflowId}`) as any
      );
      if (res.data && res.data.nodes) return res.data;
    } catch (_) {
      /* API 失败则尝试 GitHub Raw */
    }
    try {
      const rawRes = (await rxFirstValueFrom(
        this.httpService.get(`${this.GITHUB_BASE}/workflows/${workflowId}.json`, {
          responseType: 'text',
        })
      )) as any;
      return typeof rawRes.data === 'string' ? JSON.parse(rawRes.data) : rawRes.data;
    } catch (e) {
      throw new Error(`获取模板 ${workflowId} 详情失败: ${e.message}`);
    }
  }

  /** 热门推荐模板 */
  async getFeaturedWorkflows(limit: number = 12): Promise<any> {
    const cacheKey = `mp_featured_${limit}`;
    const cached = this.getCached<any>(cacheKey);
    if (cached) return cached;
    try {
      const res = (await rxFirstValueFrom(
        this.httpService.get(`${this.API_BASE}/search?q=popular&pageSize=${limit}`)
      )) as any;
      let data = res.data;
      if (data?.data) data = data.data;
      const result = Array.isArray(data) ? data.slice(0, limit) : [];
      this.setCache(cacheKey, result);
      return result;
    } catch (_) {
      return this.getWopcRecommendedWorkflows().then((r) =>
        r.flatMap((g: any) => g.workflows).slice(0, limit)
      );
    }
  }

  /** WOPC 平台专属推荐 — 按 5 大业务场景分组 */
  async getWopcRecommendedWorkflows(): Promise<any[]> {
    const cacheKey = 'mp_wopc_recommended';
    const cached = this.getCached<any[]>(cacheKey);
    if (cached) return cached;

    const groups = [
      {
        key: 'ai',
        name: 'AI 自动化',
        icon: '🤖',
        color: '#6366f1',
        keywords: ['AI chat', 'GPT', 'DeepSeek', 'OpenAI', 'LLM', 'chatbot', 'AI agent'],
      },
      {
        key: 'payment',
        name: '支付财务',
        icon: '💳',
        color: '#10b981',
        keywords: ['payment', 'Stripe', 'invoice', 'billing', 'finance', 'transaction'],
      },
      {
        key: 'notify',
        name: '通知推送',
        icon: '🔔',
        color: '#f59e0b',
        keywords: ['email', 'notification', 'SMS', 'slack', 'discord', 'telegram', 'whatsapp'],
      },
      {
        key: 'data',
        name: '数据处理',
        icon: '📊',
        color: '#3b82f6',
        keywords: ['CSV', 'Excel', 'database', 'ETL', 'transform', 'Google Sheet', 'Airtable'],
      },
      {
        key: 'marketing',
        name: '营销获客',
        icon: '📢',
        color: '#ec4899',
        keywords: ['social media', 'marketing', 'CRM', 'lead', 'newsletter', 'Twitter', 'LinkedIn'],
      },
    ];

    const results = await Promise.allSettled(
      groups.map((g) => this.searchMarketplaceWorkflows({ q: g.keywords[0], pageSize: 4 }))
    );

    const recommended = groups.map((g, i) => ({
      ...g,
      workflows: results[i].status === 'fulfilled' ? results[i].value?.data || [] : [],
    }));

    this.setCache(cacheKey, recommended);
    return recommended;
  }

  /** 导入模板为本地工作流 */
  async importTemplateAsWorkflow(templateId: string, userId: string): Promise<any> {
    const templateData = await this.getMarketplaceWorkflowDetail(templateId);
    const workflowData = {
      name: `[导入] ${templateData.name || templateId}`,
      description: `从 GitHub n8n-workflows 导入 | ${templateData.description || ''}`,
      nodes: templateData.nodes || [],
      connections: templateData.connections || {},
      settings: templateData.settings || {},
      status: 'draft',
      version: 1,
      tags: 'imported,github-marketplace',
      createdBy: userId,
    };
    const workflow = await this.prisma.n8nWorkflow.create({ data: workflowData });
    await this.audit.log(
      {} as any,
      userId === 'system' ? null : Number(userId),
      'WORKFLOW_IMPORT',
      'N8nService',
      String(workflow.id)
    );
    return workflow;
  }
}
