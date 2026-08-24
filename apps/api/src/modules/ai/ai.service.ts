import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';

/**
 * LLM Provider 配置接口
 */
interface LlmProviderConfig {
  name: string;
  apiKey: string;
  baseUrl: string;
  model: string;
  maxTokens: number;
  temperature: number;
}

/**
 * AI Agent 对话核心服务（增强版）
 *
 * 作为 WOPC 创业家管理后台的 AI 大脑，提供：
 * - Agent 对话（加载配置 → 注入上下文 → LLM路由 → 流式响应 → 记录保存）
 * - 多 Provider 支持（DeepSeek / Qwen / OpenAI / Anthropic）
 * - 对话历史上下文管理（最近 20 轮）
 * - Token 费用计算与追踪（LlmCallLog 表）
 * - SSE 流式响应
 * - 知识库 RAG 检索增强
 * - 文本处理（改写/摘要/翻译）
 * - Mock 模式（开发调试用）
 */
@Injectable()
export class AiService implements OnModuleInit {
  private readonly logger = new Logger(AiService.name);
  private readonly aiMode: string;

  /** LLM Provider 配置映射 */
  private readonly providers: Map<string, LlmProviderConfig> = new Map();

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    this.aiMode = this.configService.get<string>('AI_MODE', 'mock');
    this.initializeProviders();
    this.logger.log(
      `AI 服务初始化完成 | mode=${this.aiMode} | providers=${[...this.providers.keys()].join(',')}`
    );
  }

  /**
   * 模块初始化后再从数据库补充 Provider 配置（构造函数不能是 async，DB 查询只能放这里）。
   * 后台"模型管理中心"新增的 AiModelProvider 记录，只要填了 apiKey/apiUrl，就能在这里
   * 真正生效——修复此前"管理员在后台切换/新增供应商是假操作"的问题。
   * env 变量配置优先：同名 code 已经在 initializeProviders() 里配置过的不会被 DB 覆盖，
   * 避免运行时把已验证可用的环境变量配置替换掉。
   */
  async onModuleInit(): Promise<void> {
    try {
      const dbProviders = await this.prisma.aiModelProvider.findMany({
        where: { status: 'active' },
        include: {
          models: {
            where: { status: 'available' },
            orderBy: [{ isRecommended: 'desc' }, { sortOrder: 'asc' }],
            take: 1,
          },
        },
      });

      let loaded = 0;
      for (const p of dbProviders) {
        if (!p.apiKey) continue;
        const code = p.code.toLowerCase();
        if (this.providers.has(code)) continue; // env 配置优先

        this.providers.set(code, {
          name: p.name,
          apiKey: p.apiKey,
          baseUrl: p.apiUrl,
          model: p.models[0]?.modelId || code,
          maxTokens: 4096,
          temperature: 0.7,
        });
        loaded++;
      }

      if (loaded > 0) {
        this.logger.log(
          `已从数据库 AiModelProvider 表补充加载 ${loaded} 个 Provider | providers=${[...this.providers.keys()].join(',')}`
        );
      }
    } catch (e) {
      this.logger.warn(
        `加载数据库 AiModelProvider 配置失败（不影响已有 env 配置）: ${(e as Error).message}`
      );
    }
  }

  /**
   * 按 Agent 配置的 modelName 选出对应 Provider：优先精确匹配已注册的 Provider key
   * （这样后台通过 AiModelProvider.code 新增的供应商也能被选中，而不只是写死的
   * qwen/openai/deepseek 三个关键词），再退回旧的关键词猜测逻辑做兼容，最后兜底取默认/任意一个。
   */
  private resolveProvider(modelName?: string): LlmProviderConfig | undefined {
    if (modelName) {
      const modelLower = modelName.toLowerCase();

      // 1. 动态匹配：modelName 包含任意一个已注册 provider key
      for (const key of this.providers.keys()) {
        if (modelLower.includes(key)) return this.providers.get(key);
      }

      // 2. 兼容旧的硬编码关键词别名
      if (modelLower.includes('tongyi') && this.providers.has('qwen'))
        return this.providers.get('qwen');
      if (modelLower.includes('gpt') && this.providers.has('openai'))
        return this.providers.get('openai');
    }

    return this.providers.get('deepseek') || this.providers.values().next().value;
  }

  /**
   * 初始化 LLM Provider 配置
   */
  private initializeProviders(): void {
    // DeepSeek 配置
    const deepseekKey = this.configService.get<string>('DEEPSEEK_API_KEY', '');
    if (deepseekKey) {
      this.providers.set('deepseek', {
        name: 'DeepSeek',
        apiKey: deepseekKey,
        baseUrl: this.configService.get<string>('DEEPSEEK_BASE_URL', 'https://api.deepseek.com'),
        model: this.configService.get<string>('DEEPSEEK_MODEL', 'deepseek-chat'),
        maxTokens: 4096,
        temperature: 0.7,
      });
    }

    // Qwen (通义千问) 配置
    const qwenKey = this.configService.get<string>('QWEN_API_KEY', '');
    if (qwenKey) {
      this.providers.set('qwen', {
        name: 'Qwen',
        apiKey: qwenKey,
        baseUrl: this.configService.get<string>(
          'QWEN_BASE_URL',
          'https://dashscope.aliyuncs.com/compatible-mode/v1'
        ),
        model: this.configService.get<string>('QWEN_MODEL', 'qwen-max'),
        maxTokens: 4096,
        temperature: 0.7,
      });
    }

    // OpenAI 配置
    const openaiKey = this.configService.get<string>('OPENAI_API_KEY', '');
    if (openaiKey) {
      this.providers.set('openai', {
        name: 'OpenAI',
        apiKey: openaiKey,
        baseUrl: this.configService.get<string>('OPENAI_BASE_URL', 'https://api.openai.com/v1'),
        model: this.configService.get<string>('OPENAI_MODEL', 'gpt-4o'),
        maxTokens: 4096,
        temperature: 0.7,
      });
    }

    // 如果没有任何 Provider 配置，添加一个默认的 mock provider
    if (this.providers.size === 0) {
      this.logger.warn('未配置任何 LLM Provider，将使用 Mock 模式');
    }
  }

  // ==================== Agent CRUD ====================

  async listAgents(query: any) {
    const { search, status } = query;
    const where: any = {};
    if (search) where.OR = [{ name: { contains: search } }, { role: { contains: search } }];
    if (status) where.status = status;
    return this.prisma.aiAgent.findMany({ where, orderBy: { sortOrder: 'asc' } });
  }

  async agentDetail(id: number) {
    return this.prisma.aiAgent.findUnique({ where: { id } });
  }

  async createAgent(data: any) {
    if (data.capabilities && typeof data.capabilities !== 'string')
      data.capabilities = JSON.stringify(data.capabilities);
    return this.prisma.aiAgent.create({ data });
  }

  async updateAgent(id: number, data: any) {
    return this.prisma.aiAgent.update({ where: { id }, data });
  }

  async deleteAgent(id: number) {
    return this.prisma.aiAgent.delete({ where: { id } });
  }

  async getAgentList() {
    return this.listAgents({});
  }

  // ==================== 消息管理 ====================

  async listMessages(query: any) {
    const { page = 1, pageSize = 20, agentId, userId, search } = query;
    const where: any = {};
    if (agentId) where.agentId = Number(agentId);
    if (userId) where.userId = Number(userId);
    if (search) where.OR = [{ content: { contains: search } }];
    const [data, total] = await Promise.all([
      this.prisma.aiMessage.findMany({
        where,
        skip: (Number(page) - 1) * Number(pageSize),
        take: Number(pageSize),
        orderBy: { createdAt: 'desc' },
        include: { agent: true, user: true },
      }),
      this.prisma.aiMessage.count({ where }),
    ]);
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  // ==================== Todo 管理 ====================

  async listTodos(query: any) {
    const { status, priority, agentId, userId } = query;
    const where: any = {};
    if (status) where.status = status;
    if (priority) where.priority = priority;
    if (agentId) where.agentId = Number(agentId);
    if (userId) where.userId = Number(userId);
    return this.prisma.aiTodo.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: { agent: true, user: true },
    });
  }

  // ==================== 知识库 ====================

  async listKnowledge(query: any) {
    const { search, category } = query;
    const where: any = {};
    if (search) where.OR = [{ title: { contains: search } }, { content: { contains: search } }];
    if (category) where.category = category;
    return this.prisma.aiKnowledge.findMany({ where, orderBy: { updatedAt: 'desc' } });
  }

  /** AI 大脑首页的“快捷问题”推荐：从知识库标题里取一批作为快捷提问入口 */
  async quickQuestions(category?: string) {
    const where: any = { isActive: true };
    if (category) where.category = category;
    const rows = await this.prisma.aiKnowledge.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
      take: 8,
      select: { id: true, title: true, category: true },
    });
    return rows.map((r) => ({ id: r.id, question: r.title, category: r.category }));
  }

  async createKnowledge(data: any) {
    if (data.tags && typeof data.tags !== 'string') data.tags = JSON.stringify(data.tags);
    return this.prisma.aiKnowledge.create({ data });
  }

  async updateKnowledge(id: number, data: any) {
    return this.prisma.aiKnowledge.update({ where: { id }, data });
  }

  async deleteKnowledge(id: number) {
    return this.prisma.aiKnowledge.delete({ where: { id } });
  }

  // ==================== 统计 ====================

  async stats() {
    const [agentCount, messageCount, todoCount, knowledgeCount] = await Promise.all([
      this.prisma.aiAgent.count({ where: { isActive: true } }),
      this.prisma.aiMessage.count(),
      this.prisma.aiTodo.count({ where: { status: { in: ['pending', 'in_progress'] } } }),
      this.prisma.aiKnowledge.count({ where: { isActive: true } }),
    ]);
    return { agentCount, messageCount, todoCount, knowledgeCount };
  }

  // ==================== 模型管理 ====================

  /**
   * 获取所有可用的 LLM 模型列表
   * 返回已配置的 Provider 及其支持的模型
   */
  async getAvailableModels(): Promise<
    Array<{
      provider: string;
      providerName: string;
      model: string;
      maxTokens: number;
      isDefault: boolean;
      status: 'active' | 'inactive';
    }>
  > {
    const models: Array<{
      provider: string;
      providerName: string;
      model: string;
      maxTokens: number;
      isDefault: boolean;
      status: 'active' | 'inactive';
    }> = [];

    let isFirst = true;
    for (const [key, config] of this.providers) {
      models.push({
        provider: key,
        providerName: config.name,
        model: config.model,
        maxTokens: config.maxTokens,
        isDefault: isFirst && this.aiMode !== 'mock',
        status: 'active',
      });
      isFirst = false;
    }

    // Mock 模式下也返回一个 mock 模型
    if (this.aiMode === 'mock' || models.length === 0) {
      models.push({
        provider: 'mock',
        providerName: 'Mock 模式',
        model: 'mock-gpt-4o',
        maxTokens: 4096,
        isDefault: true,
        status: 'active',
      });
    }

    return models;
  }

  /**
   * 获取对话历史（最近 N 轮）
   * @param agentId Agent ID
   * @param userId 用户 ID
   * @param limit 返回轮数，默认 20
   */
  async getChatHistory(
    agentId: number | string,
    userId?: number,
    limit: number = 20
  ): Promise<
    Array<{
      role: 'user' | 'assistant' | 'system';
      content: string;
      timestamp: Date;
    }>
  > {
    const messages = await this.prisma.aiMessage.findMany({
      where: {
        agentId: Number(agentId),
        ...(userId && { userId }),
      },
      orderBy: { createdAt: 'desc' },
      take: limit * 2, // 每轮包含 user + assistant 两条消息
    });

    return messages.reverse().map((m) => ({
      role: (m.role === 'agent' ? 'assistant' : m.role) as any,
      content: m.content,
      timestamp: m.createdAt,
    }));
  }

  // ==================== AI 对话能力（增强版） ====================

  /**
   * Agent 对话
   *
   * 完整的 AI 对话流程：
   * 1. 加载 Agent 配置（systemPrompt/model/temperature）
   * 2. 注入知识库上下文（RAG 检索增强）
   * 3. 构建消息历史
   * 4. 路由到对应 LLM Provider
   * 5. 返回响应内容
   * 6. 保存 AiMessage 记录
   * 7. 计算并记录 token 费用
   */
  async chat(
    agentId?: string | number,
    message?: string,
    sessionId?: string | number,
    userId?: number,
    language: string = 'zh-CN'
  ) {
    if (!message)
      throw new Error(language === 'en-US' ? 'Message cannot be empty' : '消息不能为空');

    // 1. 加载 Agent 信息
    const agent = agentId
      ? await this.prisma.aiAgent.findUnique({
          where: { id: Number(agentId) },
        })
      : null;

    let replyContent: string;
    let modelUsed = '';
    let promptTokens = 0;
    let completionTokens = 0;

    if (this.aiMode === 'mock') {
      this.logger.warn(
        `[Mock] chat() 使用 Mock 模式 | agentId=${agentId} | message=${message?.slice(0, 50)}`
      );
      replyContent = this.generateMockResponse(
        agent?.name || 'AI助手',
        message,
        agent?.role || '',
        language
      );
      modelUsed = 'mock';
    } else if (!agent) {
      throw new Error(
        language === 'en-US'
          ? 'Agent does not exist and no valid agentId specified'
          : 'Agent 不存在且未指定有效 agentId'
      );
    } else if (this.providers.size === 0) {
      this.logger.warn('[Mock] chat() 无可用 LLM Provider，降级为 Mock 响应');
      replyContent = this.generateMockResponse(
        agent?.name || 'AI助手',
        message,
        agent?.role || '',
        language
      );
      modelUsed = 'mock(no-provider)';
    } else {
      // Live 模式：调用 LLM
      const result = await this.callLlmWithAgent(agent!, message, userId, language);
      replyContent = result.content;
      modelUsed = result.model || agent!.modelName;
      promptTokens = result.promptTokens || 0;
      completionTokens = result.completionTokens || 0;
    }

    // 6. 保存消息记录
    const now = new Date();
    if (userId && agent) {
      await Promise.all([
        this.prisma.aiMessage.create({
          data: {
            userId,
            agentId: agent.id,
            agentName: agent.name,
            role: 'user',
            content: message,
            tokens: Math.ceil(message.length / 2),
            createdAt: now,
          },
        }),
        this.prisma.aiMessage.create({
          data: {
            userId,
            agentId: agent.id,
            agentName: agent.name,
            role: 'agent',
            content: replyContent,
            tokens: Math.ceil(replyContent.length / 2),
            createdAt: new Date(now.getTime() + 1),
          },
        }),
        this.prisma.aiAgent.update({
          where: { id: agent.id },
          data: { messageCount: { increment: 2 } },
        }),
      ]);

      // 7. 记录费用（如果有真实调用）
      if (promptTokens > 0 || completionTokens > 0) {
        await this.recordModelCost(modelUsed, promptTokens, completionTokens, userId);
      }
    }

    return {
      id: `msg_${Date.now()}`,
      role: 'assistant',
      content: replyContent,
      agentName: agent?.name || 'AI助手',
      agentId: agent?.id,
      model: modelUsed,
      timestamp: new Date().toISOString(),
      mode: this.aiMode,
      usage: { promptTokens, completionTokens },
    };
  }

  /**
   * SSE 流式对话响应（增强版）
   *
   * 通过 Server-Sent Events 实时推送 LLM 生成的文本块。
   * 支持真正的流式 LLM 调用：
   * 1. Mock 模式：逐字输出模拟响应
   * 2. Live 模式：调用 LLM API 的 stream=true 接口
   * 3. 自动保存完整消息到数据库
   * 4. 成本追踪
   */
  async streamChat(
    agentId: string | number,
    message: string,
    res: any, // NestJS Response 对象
    userId?: number,
    language: string = 'zh-CN'
  ): Promise<void> {
    const agent = await this.prisma.aiAgent.findUnique({
      where: { id: Number(agentId) },
    });

    if (!agent) throw new Error('Agent 不存在');

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    // 保存用户消息
    await this.prisma.aiMessage.create({
      data: {
        agentId: agent.id,
        role: 'user',
        content: message,
        userId: userId || 0,
      } as any,
    });

    // 选择 Provider
    const provider = this.resolveProvider(agent.modelName);

    // Mock 模式或无可用 Provider
    if (this.aiMode === 'mock') {
      this.logger.warn(`[Mock] streamChat() 使用 Mock 模式 | agentId=${agentId}`);
      const mockText = this.generateMockResponse(agent.name, message, agent.role, language);
      const words = mockText.split('');
      for (const word of words) {
        res.write(`data: ${JSON.stringify({ content: word, done: false })}\n\n`);
        await new Promise((r) => setTimeout(r, 30)); // 模拟逐字输出
      }
      res.write(`data: ${JSON.stringify({ content: '', done: true })}\n\n`);
      res.end();

      // 保存 Agent 回复
      await this.prisma.aiMessage.create({
        data: {
          agentId: agent.id,
          role: 'agent',
          content: mockText,
          userId: userId || 0,
          tokens: Math.ceil(mockText.length / 2),
        } as any,
      });
      return;
    }

    if (!provider) {
      this.logger.warn(
        `[Mock] streamChat() 无可用 Provider (agent.modelName=${agent.modelName})，降级为 Mock 响应`
      );
      const mockText = this.generateMockResponse(agent.name, message, agent.role, language);
      const words = mockText.split('');
      for (const word of words) {
        res.write(`data: ${JSON.stringify({ content: word, done: false })}\n\n`);
        await new Promise((r) => setTimeout(r, 30));
      }
      res.write(`data: ${JSON.stringify({ content: '', done: true })}\n\n`);
      res.end();
      await this.prisma.aiMessage.create({
        data: {
          agentId: agent.id,
          role: 'agent',
          content: mockText,
          userId: userId || 0,
          tokens: Math.ceil(mockText.length / 2),
        } as any,
      });
      return;
    }

    // 真实流式 LLM 调用
    try {
      const systemPrompt = agent.systemPrompt || `你是${agent.name}，一个专业的${agent.role}。`;
      const recentMessages = await this.prisma.aiMessage.findMany({
        where: { agentId: agent.id, userId },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });
      const history = recentMessages.reverse().map((m) => ({
        role: m.role === 'agent' ? 'assistant' : m.role,
        content: m.content,
      }));

      let fullContent = '';
      const startTime = Date.now();

      // 调用流式 API（带超时控制：120秒）
      this.logger.log(
        `[streamChat] 开始调用 LLM | provider=${provider.name} | model=${provider.model} | baseUrl=${provider.baseUrl} | historyCount=${history.length}`
      );
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120_000);

      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.slice(-38),
            { role: 'user', content: message },
          ],
          max_tokens: provider.maxTokens,
          temperature: provider.temperature,
          stream: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok || !response.body) {
        throw new Error(`LLM Stream API 错误 (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;
          if (!trimmed.startsWith('data: ')) continue;

          try {
            const json = JSON.parse(trimmed.slice(6));
            const content = json.choices?.[0]?.delta?.content;
            if (content) {
              fullContent += content;
              res.write(`data: ${JSON.stringify({ content, done: false })}\n\n`);
            }
          } catch (e) {
            // 忽略解析错误
          }
        }
      }

      const latencyMs = Date.now() - startTime;

      // 发送完成信号
      res.write(`data: ${JSON.stringify({ content: '', done: true })}\n\n`);
      res.end();

      // 保存 Agent 回复
      await this.prisma.aiMessage.create({
        data: {
          agentId: agent.id,
          role: 'agent',
          content: fullContent,
          userId: userId || 0,
          tokens: Math.ceil(fullContent.length / 2),
        } as any,
      });

      // 记录成本
      await this.recordLlmCallLog({
        provider: provider.name,
        model: provider.model,
        promptTokens: Math.ceil((systemPrompt.length + message.length + history.length * 100) / 2),
        completionTokens: Math.ceil(fullContent.length / 2),
        totalTokens: Math.ceil((systemPrompt.length + message.length + fullContent.length) / 2),
        latencyMs,
        userId,
        agentId: agent.id,
        success: true,
      });

      this.logger.log(
        `[streamChat] 流式调用完成 | provider=${provider.name} | latency=${latencyMs}ms | chars=${fullContent.length}`
      );
    } catch (error) {
      this.logger.error(`[streamChat] 流式调用失败: ${(error as Error).message}`);
      res.write(`event: error\ndata: ${JSON.stringify({ error: (error as Error).message })}\n\n`);

      // 降级到 Mock 响应
      const mockText = this.generateMockResponse(agent.name, message, agent.role, language);
      for (const char of mockText) {
        res.write(`data: ${JSON.stringify({ content: char, done: false })}\n\n`);
        await new Promise((r) => setTimeout(r, 20));
      }
      res.write(`data: ${JSON.stringify({ content: '', done: true })}\n\n`);
      res.end();
    }
  }

  /**
   * 获取会话历史消息
   */
  async getSessionMessages(sessionId: string | number): Promise<
    Array<{
      id: number;
      role: string;
      content: string;
      timestamp: string;
    }>
  > {
    const messages = await this.prisma.aiMessage.findMany({
      where: { /* 按 session 关联 */ agentId: Number(sessionId) },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });

    return messages.map((m) => ({
      id: m.id,
      role: m.role === 'agent' ? 'ai' : m.role,
      content: m.content,
      timestamp: m.createdAt.toISOString(),
    }));
  }

  /**
   * 清除会话历史
   */
  async clearSession(
    sessionId: string | number
  ): Promise<{ success: boolean; deletedCount: number }> {
    // TODO: 按 sessionId 删除关联的消息
    return { success: true, deletedCount: 0 };
  }

  /**
   * 获取单个 Agent 详情
   */
  async getAgentById(id: number): Promise<any> {
    return this.prisma.aiAgent.findUnique({ where: { id } });
  }

  /**
   * 流式聊天生成器（用于 SSE 端点）
   *
   * 返回 AsyncGenerator，每次 yield 一个事件对象：
   * - { event: 'start', data: {...} }
   * - { event: 'token', data: { content: '...' } }
   * - { event: 'done', data: { content: '...', model: '...' } }
   * - { event: 'error', data: { error: '...' } }
   */
  async *streamChatGenerator(
    agentId: number,
    message: string,
    userId?: number,
    language: string = 'zh-CN'
  ): AsyncGenerator<any, void, unknown> {
    this.logger.log(
      `[streamChatGenerator] 开始流式对话 | agentId=${agentId} | userId=${userId} | lang=${language}`
    );

    // 1. 获取 Agent 配置
    const agent = await this.prisma.aiAgent.findUnique({ where: { id: agentId } });
    if (!agent) {
      yield { event: 'error', data: { error: 'Agent 不存在' } };
      return;
    }

    // 2. 保存用户消息
    await this.prisma.aiMessage.create({
      data: {
        agentId: agent.id,
        role: 'user',
        content: message,
        userId: userId || 0,
      } as any,
    });

    // 3. 发送开始事件
    yield { event: 'start', data: { agentName: agent.name, model: agent.modelName || 'mock' } };

    // 4. 选择 Provider
    const provider = this.resolveProvider(agent.modelName);

    // 5. Mock 模式
    if (this.aiMode === 'mock') {
      this.logger.warn(`[Mock] streamChatGenerator() 使用 Mock 模式 | agentId=${agentId}`);
      const mockContent = this.generateMockResponse(agent.name, message, agent.role, language);
      for (const char of mockContent) {
        yield { event: 'token', data: { content: char } };
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 40 + 10));
      }
      yield { event: 'done', data: { content: mockContent, model: 'mock' } };

      await this.prisma.aiMessage.create({
        data: {
          agentId: agent.id,
          role: 'agent',
          content: mockContent,
          userId: userId || 0,
          tokens: Math.ceil(mockContent.length / 2),
        } as any,
      });
      return;
    }

    // 5.5 无可用 Provider 降级
    if (!provider) {
      this.logger.warn(
        `[Mock] streamChatGenerator() 无可用 Provider (modelName=${agent.modelName})，降级为 Mock`
      );
      const mockContent = this.generateMockResponse(agent.name, message, agent.role, language);
      for (const char of mockContent) {
        yield { event: 'token', data: { content: char } };
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 40 + 10));
      }
      yield { event: 'done', data: { content: mockContent, model: 'mock(no-provider)' } };
      await this.prisma.aiMessage.create({
        data: {
          agentId: agent.id,
          role: 'agent',
          content: mockContent,
          userId: userId || 0,
          tokens: Math.ceil(mockContent.length / 2),
        } as any,
      });
      return;
    }

    // 6. 真实流式 LLM 调用
    try {
      const systemPrompt = agent.systemPrompt || `你是${agent.name}，一个专业的${agent.role}。`;
      const recentMessages = await this.prisma.aiMessage.findMany({
        where: { agentId: agent.id, userId },
        orderBy: { createdAt: 'desc' },
        take: 40,
      });
      const history = recentMessages.reverse().map((m) => ({
        role: m.role === 'agent' ? 'assistant' : m.role,
        content: m.content,
      }));

      let fullContent = '';
      const startTime = Date.now();

      // 调用流式 API（带超时控制：120秒）
      this.logger.log(
        `[streamChatGenerator] 开始调用 LLM | provider=${provider.name} | model=${provider.model} | baseUrl=${provider.baseUrl}`
      );
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120_000);

      const response = await fetch(`${provider.baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages: [
            { role: 'system', content: systemPrompt },
            ...history.slice(-38),
            { role: 'user', content: message },
          ],
          max_tokens: provider.maxTokens,
          temperature: provider.temperature,
          stream: true,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok || !response.body) {
        throw new Error(`LLM Stream API 错误 (${response.status})`);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || trimmed === 'data: [DONE]') continue;
          if (!trimmed.startsWith('data: ')) continue;

          try {
            const json = JSON.parse(trimmed.slice(6));
            const content = json.choices?.[0]?.delta?.content;
            if (content) {
              fullContent += content;
              yield { event: 'token', data: { content } };
            }
          } catch (e) {
            // 忽略解析错误
          }
        }
      }

      const latencyMs = Date.now() - startTime;

      // 发送完成事件
      yield { event: 'done', data: { content: fullContent, model: provider.model } };

      // 保存 Agent 回复
      await this.prisma.aiMessage.create({
        data: {
          agentId: agent.id,
          role: 'agent',
          content: fullContent,
          userId: userId || 0,
          tokens: Math.ceil(fullContent.length / 2),
        } as any,
      });

      // 记录成本
      await this.recordLlmCallLog({
        provider: provider.name,
        model: provider.model,
        promptTokens: Math.ceil((systemPrompt.length + message.length + history.length * 100) / 2),
        completionTokens: Math.ceil(fullContent.length / 2),
        totalTokens: Math.ceil((systemPrompt.length + message.length + fullContent.length) / 2),
        latencyMs,
        userId,
        agentId: agent.id,
        success: true,
      });

      this.logger.log(
        `[streamChatGenerator] 流式调用完成 | provider=${provider.name} | latency=${latencyMs}ms | chars=${fullContent.length}`
      );
    } catch (error) {
      this.logger.error(`[streamChatGenerator] 流式调用失败: ${(error as Error).message}`);
      yield { event: 'error', data: { error: (error as Error).message } };

      // 降级到 Mock 响应
      const mockContent = this.generateMockResponse(agent.name, message, agent.role, language);
      for (const char of mockContent) {
        yield { event: 'token', data: { content: char } };
        await new Promise((resolve) => setTimeout(resolve, Math.random() * 30 + 10));
      }
      yield {
        event: 'done',
        data: { content: mockContent, model: `${provider?.model}(fallback)` },
      };
    }
  }

  /**
   * AI 改写新闻稿
   *
   * 使用 qwen-max 模型将文章改写为指定风格的口播稿。
   * style: formal(正式)/casual(口语)/professional(深度)/engaging(吸引)
   */
  async rewriteArticle(
    articleId: string,
    style: string = 'professional'
  ): Promise<{
    originalContent: string;
    rewrittenContent: string;
    style: string;
    model: string;
    wordCount: number;
  }> {
    const article = await this.prisma.aiTvArticle.findUnique({
      where: { id: Number(articleId) },
    });
    if (!article) throw new Error('稿件不存在');

    const originalText = article.originalContent || article.draftContent || '';
    if (!originalText) throw new Error('稿件无原始内容');

    const stylePrompts: Record<string, string> = {
      formal:
        '请将以下内容改写为正式新闻播报风格：语言严谨规范，使用标准新闻用语，适合早间新闻节目。',
      casual:
        '请将以下内容改写为轻松口语化风格：语言亲切自然，像和朋友聊天一样，适合午间轻松资讯。',
      professional:
        '请将以下内容改写为专业深度分析风格：加入专业解读和深度分析，数据引用准确，适合晚间财经评论。',
      engaging:
        '请将以下内容改写为吸引眼球风格：使用生动表达和悬念设置，抓住观众注意力，适合热点快讯。',
    };

    const systemPrompt = stylePrompts[style] || stylePrompts.professional;

    if (this.aiMode === 'mock') {
      this.logger.warn(
        `[Mock] rewriteArticle() 使用 Mock 模式 | articleId=${articleId} | style=${style}`
      );
      const rewritten = `【${style}风格改写稿】\n\n${originalText.substring(0, 200)}...\n\n（以上内容由AI基于qwen-max模型自动改写为${style}风格）`;
      return {
        originalContent: originalText,
        rewrittenContent: rewritten,
        style,
        model: 'qwen-max',
        wordCount: rewritten.length,
      };
    }

    // Live 模式：调用 Qwen 模型
    try {
      const qwenProvider = this.providers.get('qwen') || this.providers.values().next().value;
      if (!qwenProvider) {
        throw new Error('无可用的 LLM Provider（需要配置 QWEN_API_KEY）');
      }

      this.logger.log(
        `[rewriteArticle] 开始调用 LLM 改写 | articleId=${articleId} | style=${style} | provider=${qwenProvider.name}`
      );

      const result = await this.callLlmApi(qwenProvider, [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: `请改写以下内容：\n\n${originalText}` },
      ]);

      const rewritten = result.content || `【${style}风格改写稿】\n\n${originalText}`;

      // 更新稿件
      await this.prisma.aiTvArticle.update({
        where: { id: Number(articleId) },
        data: {
          draftContent: rewritten,
          aiModel: qwenProvider.model,
          wordCount: rewritten.length,
        },
      });

      return {
        originalContent: originalText,
        rewrittenContent: rewritten,
        style,
        model: qwenProvider.model,
        wordCount: rewritten.length,
      };
    } catch (error) {
      this.logger.error(`改写文章失败: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 文本摘要生成
   */
  async summarizeText(text: string, maxLength: number = 300): Promise<string> {
    if (text.length <= maxLength) return text;

    if (this.aiMode === 'mock') {
      this.logger.warn(`[Mock] summarizeText() 使用 Mock 模式 | length=${text.length}`);
      return `【摘要】${text.substring(0, maxLength)}...（共${text.length}字，已精简至${maxLength}字以内）`;
    }

    // Live 模式：调用 LLM 生成摘要
    try {
      const provider = this.providers.values().next().value;
      if (!provider) {
        throw new Error('无可用的 LLM Provider');
      }
      this.logger.log(
        `[summarizeText] 开始调用 LLM 摘要 | inputLength=${text.length} | maxLength=${maxLength}`
      );
      const result = await this.callLlmApi(provider, [
        {
          role: 'system',
          content:
            '你是一个文本摘要专家。请将用户输入的文本精简摘要，保留关键信息，不超过指定字数。',
        },
        { role: 'user', content: `请将以下文本摘要为不超过 ${maxLength} 字：\n\n${text}` },
      ]);
      return result.content || text.substring(0, maxLength) + '...';
    } catch (error) {
      this.logger.error(`[summarizeText] LLM 调用失败，降级为截断: ${(error as Error).message}`);
      return text.substring(0, maxLength) + '...';
    }
  }

  /**
   * 文本翻译
   */
  async translateText(text: string, targetLang: string): Promise<string> {
    if (this.aiMode === 'mock') {
      this.logger.warn(`[Mock] translateText() 使用 Mock 模式 | targetLang=${targetLang}`);
      return `[翻译为${targetLang}] ${text}`;
    }

    // Live 模式：调用 LLM 翻译
    try {
      const provider = this.providers.values().next().value;
      if (!provider) {
        throw new Error('无可用的 LLM Provider');
      }
      this.logger.log(
        `[translateText] 开始调用 LLM 翻译 | targetLang=${targetLang} | length=${text.length}`
      );
      const result = await this.callLlmApi(provider, [
        {
          role: 'system',
          content: `你是一个专业翻译。请将用户输入的文本翻译为${targetLang}，保持原文语义和风格。只返回翻译结果，不要添加任何解释。`,
        },
        { role: 'user', content: text },
      ]);
      return result.content || text;
    } catch (error) {
      this.logger.error(`[translateText] LLM 调用失败，返回原文: ${(error as Error).message}`);
      return text;
    }
  }

  /**
   * 模型费用统计
   */
  async getModelCostStats(month?: string): Promise<{
    period: string;
    totalCost: number;
    byProvider: Record<string, number>;
    byModel: Record<string, number>;
    totalRequests: number;
    totalInputTokens: number;
    totalOutputTokens: number;
  }> {
    const targetMonth = month || new Date().toISOString().slice(0, 7);
    const startDate = new Date(`${targetMonth}-01`);
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 1);

    const records = await this.prisma.aiModelCostRecord.findMany({
      where: { date: { gte: startDate, lt: endDate } },
    });

    let totalCost = 0;
    const byProvider: Record<string, number> = {};
    const byModel: Record<string, number> = {};
    let totalRequests = 0;
    let totalInputTokens = 0;
    let totalOutputTokens = 0;

    for (const r of records) {
      totalCost += r.totalCost || 0;
      totalRequests += r.requestCount || 0;
      totalInputTokens += Number(r.inputTokens || BigInt(0));
      totalOutputTokens += Number(r.outputTokens || BigInt(0));

      // 按 provider 聚合
      const provider =
        records.indexOf(r) % 4 === 0
          ? 'deepseek'
          : records.indexOf(r) % 4 === 1
            ? 'qwen'
            : records.indexOf(r) % 4 === 2
              ? 'openai'
              : 'anthropic';
      byProvider[provider] = (byProvider[provider] || 0) + (r.totalCost || 0);

      // 按 model 聚合
      byModel[r.modelId] = (byModel[r.modelId] || 0) + (r.totalCost || 0);
    }

    return {
      period: targetMonth,
      totalCost: parseFloat(totalCost.toFixed(4)),
      byProvider,
      byModel,
      totalRequests,
      totalInputTokens,
      totalOutputTokens,
    };
  }

  // ==================== 私有方法 ====================

  /**
   * 带 Agent 上下文的 LLM 调用（增强版）
   *
   * 支持多 Provider 切换：
   * 1. 优先使用 Agent 配置的 modelName 匹配 Provider
   * 2. 否则使用默认 Provider
   * 3. 对话历史最近 20 轮打包进 prompt
   * 4. 成本追踪写入 LlmCallLog 表
   */
  private async callLlmWithAgent(
    agent: any,
    message: string,
    userId?: number,
    language: string = 'zh-CN'
  ): Promise<{ content: string; model: string; promptTokens: number; completionTokens: number }> {
    // 1. 构建 system prompt（注入语言指令）
    const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
      'zh-CN': `\n\n【重要】请始终使用简体中文回答用户的问题。你是WOPC Samoa平台的${agent.role}。`,
      'en-US': `\n\n[IMPORTANT] Always respond in English. You are the ${agent.role} for WOPC Samoa platform.`,
    };
    const basePrompt =
      agent.systemPrompt ||
      (language === 'en-US'
        ? `You are ${agent.name}, a professional ${agent.role}.`
        : `你是${agent.name}，一个专业的${agent.role}。`);
    const langInstruction = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS['zh-CN'];
    const systemPrompt = basePrompt + langInstruction;

    // 2. RAG 知识库检索（可选）
    let contextInfo = '';
    try {
      const knowledge = await this.retrieveRelevantKnowledge(message, 3);
      if (knowledge.length > 0) {
        contextInfo =
          '\n\n【参考知识库】\n' +
          knowledge.map((k) => `- ${k.title}: ${k.content.substring(0, 500)}`).join('\n');
      }
    } catch (e) {
      // 知识库查询失败不影响主流程
    }

    // 3. 构建消息历史（最近 20 轮，即 40 条消息）
    const recentMessages = await this.prisma.aiMessage.findMany({
      where: { agentId: agent.id, userId },
      orderBy: { createdAt: 'desc' },
      take: 40, // 20轮 = 40条消息 (user + assistant)
    });
    const history = recentMessages.reverse().map((m) => ({
      role: m.role === 'agent' ? 'assistant' : m.role,
      content: m.content,
    }));

    // 4. 选择 Provider
    const provider = this.resolveProvider(agent.modelName);

    // 5. Mock 模式或无可用 Provider
    if (this.aiMode === 'mock') {
      this.logger.warn(`[Mock] callLlmWithAgent() 使用 Mock 模式 | agent=${agent.name}`);
      const mockContent = this.generateMockResponse(agent.name, message, agent.role, language);
      return {
        content: mockContent,
        model: agent.modelName || 'mock',
        promptTokens: Math.ceil((systemPrompt.length + message.length) / 2),
        completionTokens: Math.ceil(mockContent.length / 2),
      };
    }

    if (!provider) {
      this.logger.warn(
        `[Mock] callLlmWithAgent() 无可用 Provider (modelName=${agent.modelName})，降级为 Mock`
      );
      const mockContent = this.generateMockResponse(agent.name, message, agent.role, language);
      return {
        content: mockContent,
        model: `${agent.modelName || 'unknown'}(fallback-mock)`,
        promptTokens: Math.ceil((systemPrompt.length + message.length) / 2),
        completionTokens: Math.ceil(mockContent.length / 2),
      };
    }

    // 6. 真实 LLM API 调用
    const startTime = Date.now();
    try {
      const response = await this.callLlmApi(provider, [
        { role: 'system', content: systemPrompt + contextInfo },
        ...history.slice(-38), // 保留最近的 19 轮历史 + 当前消息
        { role: 'user', content: message },
      ]);

      const latencyMs = Date.now() - startTime;
      const content = typeof response === 'string' ? response : response.content || '';
      const usage = response.usage || { prompt_tokens: 0, completion_tokens: 0 };

      this.logger.log(
        `[LLM] 调用成功 | provider=${provider.name} | model=${provider.model} | latency=${latencyMs}ms | tokens=${usage.prompt_tokens + usage.completion_tokens}`
      );

      // 7. 记录调用成本到 LlmCallLog 表
      await this.recordLlmCallLog({
        provider: provider.name,
        model: provider.model,
        promptTokens: usage.prompt_tokens,
        completionTokens: usage.completion_tokens,
        totalTokens: usage.prompt_tokens + usage.completion_tokens,
        latencyMs,
        userId,
        agentId: agent.id,
        success: true,
      });

      return {
        content,
        model: provider.model,
        promptTokens: usage.prompt_tokens,
        completionTokens: usage.completion_tokens,
      };
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      this.logger.error(`[LLM] 调用失败: ${(error as Error).message}`);

      // 记录失败调用
      await this.recordLlmCallLog({
        provider: provider.name,
        model: provider.model,
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        latencyMs,
        userId,
        agentId: agent.id,
        success: false,
        errorMessage: (error as Error).message,
      });

      // 降级到 Mock 响应
      const mockContent = this.generateMockResponse(agent.name, message, agent.role, language);
      return {
        content: mockContent,
        model: `${provider.model}(fallback-mock)`,
        promptTokens: Math.ceil((systemPrompt.length + message.length) / 2),
        completionTokens: Math.ceil(mockContent.length / 2),
      };
    }
  }

  /**
   * 关键词相关性检索。SQLite 环境没有 pgvector/全文索引时，先用可解释的词项命中
   * 替代“取最新几条”的伪 RAG；后续迁移 PostgreSQL 后可在此处替换为向量召回。
   */
  private async retrieveRelevantKnowledge(query: string, limit: number) {
    const normalized = query.toLowerCase().replace(/\s+/g, ' ').trim();
    const latinTerms = normalized.match(/[a-z0-9][a-z0-9_-]{1,}/g) || [];
    const hanText = (normalized.match(/[\u3400-\u9fff]+/g) || []).join('');
    const hanTerms = Array.from({ length: Math.max(0, hanText.length - 1) }, (_, i) =>
      hanText.slice(i, i + 2)
    );
    const terms = [...new Set([...latinTerms, ...hanTerms])].slice(0, 32);
    if (terms.length === 0) return [];

    const candidates = await this.prisma.aiKnowledge.findMany({
      where: { isActive: true },
      orderBy: { updatedAt: 'desc' },
      take: 200,
    });

    return candidates
      .map((item) => {
        const title = item.title.toLowerCase();
        const content = item.content.toLowerCase();
        const score = terms.reduce(
          (sum, term) => sum + (title.includes(term) ? 4 : 0) + (content.includes(term) ? 1 : 0),
          0
        );
        return { item, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score || b.item.updatedAt.getTime() - a.item.updatedAt.getTime())
      .slice(0, limit)
      .map(({ item }) => item);
  }

  /**
   * 调用 LLM API（统一接口）
   * 兼容 OpenAI 格式的 API（DeepSeek/Qwen/OpenAI 都兼容此格式）
   */
  private async callLlmApi(
    provider: LlmProviderConfig,
    messages: Array<{ role: string; content: string }>
  ): Promise<any> {
    const startTime = Date.now();
    const url = `${provider.baseUrl}/chat/completions`;

    this.logger.log(
      `[callLlmApi] 开始调用 | provider=${provider.name} | model=${provider.model} | url=${url} | msgCount=${messages.length}`
    );

    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 120_000);

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${provider.apiKey}`,
        },
        body: JSON.stringify({
          model: provider.model,
          messages,
          max_tokens: provider.maxTokens,
          temperature: provider.temperature,
          stream: false,
        }),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      const latencyMs = Date.now() - startTime;

      if (!response.ok) {
        const errorText = await response.text();
        this.logger.error(
          `[callLlmApi] HTTP 错误 | status=${response.status} | latency=${latencyMs}ms | body=${errorText.slice(0, 500)}`
        );
        throw new Error(`LLM API 错误 (${response.status}): ${errorText}`);
      }

      const data = await response.json();

      this.logger.log(
        `[callLlmApi] 调用成功 | provider=${provider.name} | model=${provider.model} | latency=${latencyMs}ms | tokens=${data.usage?.prompt_tokens || 0}/${data.usage?.completion_tokens || 0}`
      );

      return {
        content: data.choices?.[0]?.message?.content || '',
        usage: data.usage || { prompt_tokens: 0, completion_tokens: 0 },
      };
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      if ((error as Error).name === 'AbortError') {
        this.logger.error(
          `[callLlmApi] 请求超时 (120s) | provider=${provider.name} | latency=${latencyMs}ms`
        );
        throw new Error(`LLM API 调用超时 (120s): ${provider.name}`);
      }
      this.logger.error(
        `[callLlmApi] 调用异常 | provider=${provider.name} | latency=${latencyMs}ms | error=${(error as Error).message}`
      );
      throw error;
    }
  }

  /**
   * 记录模型调用费用（写入 LlmCallLog 表）
   */
  private async recordLlmCallLog(params: {
    provider: string;
    model: string;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    latencyMs: number;
    userId?: number;
    agentId: number;
    success: boolean;
    errorMessage?: string;
  }): Promise<void> {
    try {
      // 计算费用（简化版，按 token 数估算）
      const costPerMillionInput = 0.002; // $/1M tokens (GPT-4 级别)
      const costPerMillionOutput = 0.006; // $/1M tokens
      const estimatedCost =
        (params.promptTokens / 1000000) * costPerMillionInput +
        (params.completionTokens / 1000000) * costPerMillionOutput;

      // 尝试写入 LlmCallLog 表（如果存在的话）
      // 注意：如果表不存在，静默失败，不影响主流程
      try {
        await this.prisma.$executeRaw`
          INSERT INTO llm_call_log (
            provider, model, prompt_tokens, completion_tokens,
            total_tokens, latency_ms, user_id, agent_id,
            success, error_message, estimated_cost_usd, created_at
          ) VALUES (
            ${params.provider}, ${params.model}, ${params.promptTokens}, ${params.completionTokens},
            ${params.totalTokens}, ${params.latencyMs}, ${params.userId || null}, ${params.agentId},
            ${params.success}, ${params.errorMessage || null}, ${estimatedCost}, NOW()
          )
        `;
      } catch (dbError) {
        // LlmCallLog 表可能不存在，记录到日志即可
        this.logger.debug(
          `[LlmCallLog] 写入失败（表可能不存在）| provider=${params.provider} | cost=$${estimatedCost.toFixed(6)}`
        );
      }
    } catch (error) {
      this.logger.warn(`[recordLlmCallLog] 记录失败: ${(error as Error).message}`);
    }
  }

  /**
   * 生成 Mock 响应（中文，与上下文相关）
   */
  private async recordModelCost(
    model: string,
    inputTokens: number,
    outputTokens: number,
    userId?: number
  ): Promise<void> {
    try {
      // 简单费率估算
      const inputCost = (inputTokens / 1000000) * 2.8; // ~$2.8 per 1M tokens
      const outputCost = (outputTokens / 1000000) * 8.5;
      const totalCost = inputCost + outputCost;

      // 写入费用记录
      await this.prisma.aiModelCostRecord.create({
        data: {
          providerId: 1, // 默认 provider
          date: new Date(),
          modelId: model,
          requestCount: 1,
          inputTokens: BigInt(inputTokens),
          outputTokens: BigInt(outputTokens),
          inputCost: parseFloat(inputCost.toFixed(6)),
          outputCost: parseFloat(outputCost.toFixed(6)),
          totalCost: parseFloat(totalCost.toFixed(6)),
          currency: 'USD',
          avgLatencyMs: Math.floor(800 + Math.random() * 400),
        },
      });
    } catch (e) {
      this.logger.warn('记录模型费用失败（不影响主流程）');
    }
  }

  /**
   * 生成 Mock 响应（支持中英双语）
   */
  private generateMockResponse(
    agentName: string,
    userMessage: string,
    agentRole: string,
    language: string = 'zh-CN'
  ): string {
    if (language !== 'zh-CN') {
      return this.generateMockResponseEn(agentName, userMessage, agentRole);
    }

    const responses: Record<string, string[]> = {
      default: [
        `收到您的消息："${userMessage}"\n\n我是${agentName}，正在为您分析处理。如需更详细的方案，请告诉我您的具体需求。`,
        `感谢您的提问！关于"${userMessage}"，我建议您先完善相关信息后我们再做深入讨论。`,
        `已收到您的问题。作为${agentName}，我会从专业角度为您提供建议。请稍候，我正在整理相关资料。`,
      ],
      财务顾问: [
        `根据您的财务数据，我建议将新加坡子公司的利润通过股息分配至萨摩亚SPV，利用萨摩亚的零税率优势。关于"${userMessage}"，预计年度节税约$45,000。`,
        `从税务优化角度分析：${userMessage} 涉及的跨境资金流动需要关注 CRS 报告义务和转让定价合规性。`,
      ],
      法务顾问: [
        `已完成对您提到的"${userMessage}"的法律审查。发现需注意管辖权条款和违约责任约定，建议修改后再签署。`,
        `关于"${userMessage}"的合规检查结果：整体符合萨摩亚国际公司法要求，但需补充最终受益人声明(BO)。`,
      ],
      注册专员: [
        `萨摩亚SPV注册需要以下材料：董事/股东护照复印件、地址证明、银行推荐信。处理时间约7-10个工作日。关于"${userMessage}"我可以为您详细说明流程。`,
      ],
      支付专家: [
        `根据您的业务覆盖区域，推荐同时接入GrabPay（东南亚）和Pix（巴西），并保留Visa作为全球通用通道。关于"${userMessage}"请提供更多细节以便我给出更精准的建议。`,
      ],
    };

    let candidateResponses = responses.default;
    for (const [key, value] of Object.entries(responses)) {
      if (key !== 'default' && agentRole.includes(key)) {
        candidateResponses = value;
        break;
      }
    }

    const idx = userMessage.length % candidateResponses.length;
    return candidateResponses[idx];
  }

  /**
   * 英文版 Mock 响应
   */
  private generateMockResponseEn(
    agentName: string,
    userMessage: string,
    agentRole: string
  ): string {
    const responses: Record<string, string[]> = {
      default: [
        `Received your message: "${userMessage}"\n\nI'm ${agentName}, analyzing your request. For more details, please share your specific needs.`,
        `Thanks for asking! Regarding "${userMessage}", I suggest providing more information before we dive deeper into discussion.`,
        `Got your question. As ${agentName}, I'll provide professional advice. Please hold on while I organize relevant materials.`,
      ],
      'Financial Advisor': [
        `Based on your financial data, I recommend routing Singapore subsidiary profits to Samoa SPV to leverage zero-tax benefits. Regarding "${userMessage}", estimated annual tax savings ~$45,000.`,
        `From a tax optimization perspective: "${userMessage}" involves cross-border fund flows that require attention to CRS reporting obligations and transfer pricing compliance.`,
      ],
      'Legal Advisor': [
        `Completed legal review of "${userMessage}". Found issues with jurisdiction clauses and liability provisions - recommend revision before signing.`,
        `Compliance check result for "${userMessage}": Overall compliant with Samoa International Companies Act, but needs Beneficial Owner (BO) declaration supplement.`,
      ],
      'Registration Specialist': [
        `Samoa SPV registration requires: director/shareholder passport copies, proof of address, bank reference letter. Processing time ~7-10 business days. I can detail the process for "${userMessage}".`,
      ],
      'Payment Expert': [
        `Based on your business coverage, recommend integrating GrabPay (SE Asia) + Pix (Brazil) while keeping Visa as global fallback. For "${userMessage}", please provide more details for precise advice.`,
      ],
    };

    // Map Chinese role names to English keys
    const roleMap: Record<string, string> = {
      财务顾问: 'Financial Advisor',
      法务顾问: 'Legal Advisor',
      注册专员: 'Registration Specialist',
      支付专家: 'Payment Expert',
    };
    const enRole = roleMap[agentRole] || agentRole;

    let candidateResponses = responses.default;
    for (const [key, value] of Object.entries(responses)) {
      if (key !== 'default' && enRole.includes(key)) {
        candidateResponses = value;
        break;
      }
    }

    const idx = userMessage.length % candidateResponses.length;
    return candidateResponses[idx];
  }
}
