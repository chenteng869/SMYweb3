import { Injectable, Logger } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { firstValueFrom } from 'rxjs';
const rxFirstValueFrom = firstValueFrom as any;

/** GitHub n8n-workflows 仓库数据源配置 */
const GITHUB_WORKFLOWS_BASE = 'https://raw.githubusercontent.com/Zie619/n8n-workflows/main';
const WORKFLOWS_API_BASE = 'https://zie619.github.io/n8n-workflows/api';

/** 缓存条目接口 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
}

/** 缓存 TTL: 5 分钟 */
const CACHE_TTL_MS = 5 * 60 * 1000;

/**
 * GitHub n8n-workflows 模板市场集成服务
 *
 * 对接 Zie619/n8n-workflows 仓库（4300+ 工作流模板），
 * 提供分类浏览、搜索、详情获取和 WOPC 业务场景推荐能力。
 *
 * 数据源优先级：
 * 1. 在线 API (WORKFLOWS_API_BASE) - 实时搜索/分类
 * 2. GitHub Raw (GITHUB_WORKFLOWS_BASE) - 单个模板 JSON 获取
 */
@Injectable()
export class N8nIntegrationService {
  private readonly logger = new Logger(N8nIntegrationService.name);

  /** 内存缓存 */
  private cache = new Map<string, CacheEntry<any>>();

  constructor(private httpService: HttpService) {}

  // ==================== 私有辅助方法 ====================

  /** 带缓存的 GET 请求 */
  private async cachedGet<T>(key: string, url: string): Promise<T> {
    const cached = this.cache.get(key);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.data as T;
    }

    try {
      const response = await rxFirstValueFrom(this.httpService.get<T>(url, { timeout: 15000 }));
      const data = (response as any).data;
      this.cache.set(key, { data, timestamp: Date.now() });
      return data as T;
    } catch (error: any) {
      this.logger.warn(`[GitHub模板] 请求失败 ${url}: ${error.message}`);
      // 返回缓存中的旧数据（即使过期）
      if (cached) return cached.data as T;
      throw error;
    }
  }

  /** 清除指定缓存 */
  private clearCache(key?: string) {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }

  /** 将 GitHub API 格式转换为统一的工作流卡片格式 */
  private transformWorkflowItem(item: any): any {
    const nodes = item.nodes || [];
    const nodeCount = Array.isArray(nodes) ? nodes.length : item.nodeCount || 0;

    return {
      id: item.id || item.name?.replace(/[^a-zA-Z0-9]/g, '_').toLowerCase(),
      name: item.name || item.title || '未命名工作流',
      description: item.description || item.desc || '',
      category: item.category || 'other',
      tags: item.tags || [],
      nodeCount,
      author: item.author || '社区贡献者',
      source: 'github-marketplace',
      coverColor: this.getCategoryColor(item.category),
      rawJsonUrl: item.path
        ? `${GITHUB_WORKFLOWS_BASE}/${item.path}`
        : `${GITHUB_WORKFLOWS_BASE}/workflows/${item.category || 'other'}/${item.id}.json`,
      ...item,
    };
  }

  /** 根据分类获取渐变色 */
  private getCategoryColor(category?: string): string {
    const colorMap: Record<string, string> = {
      ai: 'from-purple-600 to-pink-500',
      automation: 'from-blue-600 to-cyan-500',
      'data-processing': 'from-indigo-600 to-blue-500',
      notification: 'from-red-600 to-orange-500',
      ecommerce: 'from-amber-500 to-yellow-400',
      social: 'from-orange-500 to-red-500',
      crm: 'from-emerald-600 to-teal-500',
      finance: 'from-green-600 to-emerald-500',
      marketing: 'from-violet-600 to-purple-500',
      productivity: 'from-slate-700 to-slate-500',
      integration: 'from-teal-600 to-cyan-500',
      monitoring: 'from-rose-600 to-pink-500',
      security: 'from-red-700 to-red-500',
    };
    return colorMap[category || ''] || 'from-slate-600 to-slate-400';
  }

  // ==================== 公开 API ====================

  /**
   * 获取模板分类列表
   * @returns 分类数组，包含名称、数量、图标
   */
  async getCategories(): Promise<{
    categories: Array<{ name: string; count: number; icon: string }>;
  }> {
    try {
      const result = await this.cachedGet<any>(
        'marketplace_categories',
        `${WORKFLOWS_API_BASE}/categories`
      );

      // 兼容不同返回格式
      let categories: Array<{ name: string; count: number; icon: string }> = [];

      if (Array.isArray(result)) {
        categories = result.map((cat: any) => ({
          name: cat.name || cat.key || cat.category || String(cat),
          count: cat.count || 0,
          icon:
            cat.icon || this.getCategoryIcon(cat.name || cat.key || cat.category || String(cat)),
        }));
      } else if (result.categories && Array.isArray(result.categories)) {
        categories = result.categories.map((cat: any) => ({
          name: cat.name || String(cat),
          count: cat.count || 0,
          icon: cat.icon || this.getCategoryIcon(cat.name || String(cat)),
        }));
      } else if (result.data && Array.isArray(result.data)) {
        categories = result.data.map((cat: any) => ({
          name: cat.name || cat.key || String(cat),
          count: cat.count || 0,
          icon: cat.icon || this.getCategoryIcon(cat.name || cat.key || String(cat)),
        }));
      }

      // 如果 API 返回空，使用默认分类兜底
      if (categories.length === 0) {
        categories = this.getDefaultCategories();
      }

      return { categories };
    } catch (error: any) {
      this.logger.warn(`[GitHub模板] 获取分类列表失败，使用默认分类: ${error.message}`);
      return { categories: this.getDefaultCategories() };
    }
  }

  /**
   * 搜索工作流模板
   * 支持关键词搜索 + 分类过滤 + 分页
   */
  async searchWorkflows(params: {
    q?: string;
    category?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: any[]; total: number; page: number; pageSize: number }> {
    const { q = '', category = '', page = 1, pageSize = 20 } = params;

    try {
      const queryParams = new URLSearchParams();
      if (q) queryParams.set('q', q);
      if (category) queryParams.set('category', category);
      queryParams.set('page', String(page));
      queryParams.set('pageSize', String(pageSize));

      const cacheKey = `marketplace_search_${q}_${category}_${page}_${pageSize}`;
      const url = `${WORKFLOWS_API_BASE}/search?${queryParams.toString()}`;
      const result = await this.cachedGet<any>(cacheKey, url);

      // 解析不同格式的响应
      let workflows: any[] = [];
      let total = 0;

      if (result.data && Array.isArray(result.data)) {
        workflows = result.data.map((item: any) => this.transformWorkflowItem(item));
        total = result.total || result.count || workflows.length;
      } else if (Array.isArray(result)) {
        workflows = result.map((item: any) => this.transformWorkflowItem(item));
        total = workflows.length;
      } else if (result.workflows && Array.isArray(result.workflows)) {
        workflows = result.workflows.map((item: any) => this.transformWorkflowItem(item));
        total = result.total || result.count || workflows.length;
      } else if (typeof result === 'object') {
        // 尝试从任何可能的字段提取
        const arrKey = Object.keys(result).find((k) => Array.isArray(result[k]));
        if (arrKey) {
          workflows = result[arrKey].map((item: any) => this.transformWorkflowItem(item));
          total = result.total || result.count || workflows.length;
        }
      }

      return {
        data: workflows,
        total,
        page: Number(page),
        pageSize: Number(pageSize),
      };
    } catch (error: any) {
      this.logger.warn(`[GitHub模板] 搜索失败: ${error.message}`);
      return { data: [], total: 0, page: Number(page), pageSize: Number(pageSize) };
    }
  }

  /**
   * 获取单个工作流模板的完整 JSON
   * @param workflowId 工作流 ID 或文件路径
   */
  async getWorkflowDetail(workflowId: string): Promise<any> {
    const cacheKey = `marketplace_detail_${workflowId}`;

    try {
      // 优先尝试在线 API
      const apiUrl = `${WORKFLOWS_API_BASE}/workflow/${encodeURIComponent(workflowId)}`;
      const apiResult = await rxFirstValueFrom(this.httpService.get(apiUrl, { timeout: 15000 }));

      const data = (apiResult as any)?.data;
      if (data && (data.nodes || data.name || Object.keys(data).length > 2)) {
        this.cache.set(cacheKey, { data, timestamp: Date.now() });
        return this.transformWorkflowItem(data);
      }
    } catch {
      // API 失败时尝试 GitHub Raw
    }

    // 回退到 GitHub Raw URL
    try {
      const rawUrl = workflowId.startsWith('http')
        ? workflowId
        : `${GITHUB_WORKFLOWS_BASE}/workflows/${workflowId}.json`;

      const rawResult = (await rxFirstValueFrom(this.httpService.get(rawUrl, { timeout: 15000 }))) as any;

      const rawData = (rawResult as any)?.data;
      if (rawData) {
        this.cache.set(cacheKey, { data: rawData, timestamp: Date.now() });
        return this.transformWorkflowItem({ ...rawData, id: workflowId });
      }
    } catch (rawError: any) {
      this.logger.warn(`[GitHub模板] 获取模板详情失败 (${workflowId}): ${rawError.message}`);
    }

    throw new Error(`无法获取模板 "${workflowId}" 的详细信息`);
  }

  /**
   * 获取热门/推荐模板
   * @param limit 返回数量限制，默认 12
   */
  async getFeaturedWorkflows(limit: number = 12): Promise<any[]> {
    try {
      const cacheKey = `marketplace_featured_${limit}`;

      // 尝试通过搜索热门关键词获取
      const result = await this.searchWorkflows({ q: '', page: 1, pageSize: limit });

      if (result.data.length > 0) {
        return result.data.slice(0, limit);
      }

      // 如果搜索无结果，尝试 stats 接口获取推荐
      const statsUrl = `${WORKFLOWS_API_BASE}/stats`;
      const stats = await this.cachedGet<any>('marketplace_stats', statsUrl);

      if (stats.featured || stats.popular || stats.recommended) {
        const list = stats.featured || stats.popular || stats.recommended;
        return (Array.isArray(list) ? list : [])
          .slice(0, limit)
          .map((item: any) => this.transformWorkflowItem(item));
      }

      return [];
    } catch (error: any) {
      this.logger.warn(`[GitHub模板] 获取推荐模板失败: ${error.message}`);
      return [];
    }
  }

  /**
   * 按 WOPC 业务场景获取推荐模板
   * 为 WOPC 平台筛选适合的模板：AI聊天、支付通知、邮件发送、CRM、数据处理等
   */
  async getWopcRecommendedWorkflows(): Promise<{
    groups: Array<{
      key: string;
      label: string;
      icon: string;
      description: string;
      color: string;
      workflows: any[];
    }>;
  }> {
    // WOPC 平台业务场景分组定义
    const wopcGroups = [
      {
        key: 'ai-automation',
        label: 'AI 自动化',
        icon: 'Brain',
        description: 'AI 聊天、内容生成、智能分析等 AI 驱动的工作流',
        color: 'from-purple-600 to-pink-500',
        keywords: ['AI', 'chat', 'gpt', 'openai', 'claude', 'LLM', 'chatbot', '智能', 'AI'],
      },
      {
        key: 'payment-finance',
        label: '支付财务',
        icon: 'CreditCard',
        description: '支付通知、财务对账、发票处理等资金相关流程',
        color: 'from-green-600 to-emerald-500',
        keywords: [
          'payment',
          '支付',
          'finance',
          '财务',
          'invoice',
          '发票',
          'stripe',
          'alipay',
          '支付宝',
        ],
      },
      {
        key: 'notification-push',
        label: '通知推送',
        icon: 'Bell',
        description: '多渠道消息通知、告警聚合、状态更新推送',
        color: 'from-red-600 to-orange-500',
        keywords: [
          'notification',
          'notify',
          'alert',
          '通知',
          '告警',
          'push',
          'slack',
          'email',
          'dingtalk',
          '钉钉',
          'wechat',
          '微信',
        ],
      },
      {
        key: 'data-processing',
        label: '数据处理',
        icon: 'Database',
        description: 'ETL 数据管道、数据同步、清洗转换和分析报表',
        color: 'from-indigo-600 to-blue-500',
        keywords: [
          'data',
          '数据',
          'sync',
          '同步',
          'ETL',
          'database',
          '数据库',
          'csv',
          'excel',
          'transform',
          '转换',
        ],
      },
      {
        key: 'marketing-acquisition',
        label: '营销获客',
        icon: 'Megaphone',
        description: '社交媒体运营、内容发布、线索管理和客户触达',
        color: 'from-violet-600 to-purple-500',
        keywords: [
          'marketing',
          '营销',
          'social',
          '社媒',
          'crm',
          'customer',
          'lead',
          '线索',
          'acquisition',
          '获客',
          'twitter',
          '小红书',
        ],
      },
    ];

    const groups = await Promise.all(
      wopcGroups.map(async (group) => {
        // 为每个分组搜索相关模板
        const searchResults = await Promise.all(
          group.keywords.slice(0, 3).map((keyword) =>
            this.searchWorkflows({ q: keyword, page: 1, pageSize: 4 }).catch(() => ({
              data: [],
              total: 0,
              page: 1,
              pageSize: 4,
            }))
          )
        );

        // 合并并去重
        const allWorkflows = searchResults.flatMap((r) => r.data);
        const uniqueWorkflows = allWorkflows
          .filter((wf, idx, self) => self.findIndex((w) => w.id === wf.id) === idx)
          .slice(0, 6);

        return {
          ...group,
          workflows: uniqueWorkflows.map((wf) => this.transformWorkflowItem(wf)),
        };
      })
    );

    return { groups };
  }

  /**
   * 导入 GitHub 模板为本地工作流
   * 从 GitHub 获取模板 JSON 并转换为本地格式保存到数据库
   */
  async importTemplateAsWorkflow(
    workflowId: string,
    userId: number
  ): Promise<{
    success: boolean;
    workflow?: any;
    error?: string;
  }> {
    try {
      // 1. 获取远程模板完整 JSON
      const templateData = await this.getWorkflowDetail(workflowId);

      // 2. 数据格式验证
      if (!templateData || !templateData.name) {
        return { success: false, error: '模板数据无效：缺少必要字段' };
      }

      // 3. 构建本地工作流数据（返回给 Controller 层做持久化）
      const workflowData = {
        name: `[市场] ${templateData.name}`,
        description: templateData.description || `从 GitHub 模板市场导入: ${workflowId}`,
        nodes: templateData.nodes ? JSON.stringify(templateData.nodes) : null,
        connections: templateData.connections ? JSON.stringify(templateData.connections) : null,
        settings: templateData.settings ? JSON.stringify(templateData.settings) : null,
        tags: JSON.stringify([
          ...(templateData.tags || []),
          'github-marketplace',
          templateData.category || 'imported',
        ]),
        status: 'draft' as const,
        version: 1,
        runCount: 0,
        source: 'github-marketplace',
        sourceId: workflowId,
      };

      this.logger.log(`[GitHub模板] 用户 ${userId} 导入模板: ${templateData.name} (${workflowId})`);

      return { success: true, workflow: workflowData };
    } catch (error: any) {
      this.logger.error(`[GitHub模板] 导入模板失败 (${workflowId}): ${error.message}`);
      return { success: false, error: error.message || '导入过程中发生未知错误' };
    }
  }

  // ==================== 辅助方法 ====================

  /** 默认分类列表（API 不可用时的降级方案） */
  private getDefaultCategories(): Array<{ name: string; count: number; icon: string }> {
    return [
      { name: '全部', count: 0, icon: 'LayoutGrid' },
      { name: '自动化办公', count: 0, icon: 'Briefcase' },
      { name: '数据同步', count: 0, icon: 'RefreshCw' },
      { name: 'AI 应用', count: 0, icon: 'Brain' },
      { name: '通知推送', count: 0, icon: 'Bell' },
      { name: '电商运营', count: 0, icon: 'ShoppingCart' },
      { name: '社交媒体', count: 0, icon: 'Share2' },
      { name: '数据处理', count: 0, icon: 'Database' },
      { name: '监控运维', count: 0, icon: 'Activity' },
      { name: '支付财务', count: 0, icon: 'CreditCard' },
      { name: 'CRM 客户', count: 0, icon: 'Users' },
      { name: '营销获客', count: 0, icon: 'Megaphone' },
    ];
  }

  /** 根据分类名称获取图标名称 */
  private getCategoryIcon(categoryName: string): string {
    const iconMap: Record<string, string> = {
      全部: 'LayoutGrid',
      automation: 'Zap',
      ai: 'Brain',
      data: 'Database',
      notification: 'Bell',
      ecommerce: 'ShoppingCart',
      social: 'Share2',
      crm: 'Users',
      finance: 'CreditCard',
      marketing: 'Megaphone',
      monitoring: 'Activity',
      productivity: 'Briefcase',
      integration: 'Plug',
      security: 'Shield',
      自动化办公: 'Briefcase',
      数据同步: 'RefreshCw',
      'AI 应用': 'Brain',
      通知推送: 'Bell',
      电商运营: 'ShoppingCart',
      社交媒体: 'Share2',
      数据处理: 'Database',
      监控运维: 'Activity',
      支付财务: 'CreditCard',
      'CRM 客户': 'Users',
      营销获客: 'Megaphone',
    };
    return iconMap[categoryName] || 'GitBranch';
  }
}
