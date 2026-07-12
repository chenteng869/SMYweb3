import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  Req,
  Res,
  Sse,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { Response } from 'express';
import { Observable } from 'rxjs';
import { MessageEvent } from '@nestjs/common';
import { AiService } from './ai.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';
import { AuditService } from '../../common/audit.service';

@ApiTags('🤖 AI 大脑')
@Controller('ai')
export class AiController {
  constructor(
    private svc: AiService,
    private audit: AuditService
  ) {}

  // Agents
  @Get('agents')
  @ApiOperation({ summary: 'AI 顾问列表' })
  listAgents(@Query() q: any) {
    return this.svc.listAgents(q);
  }

  @Get('agents/:id')
  @ApiOperation({ summary: 'AI 顾问详情' })
  agentDetail(@Param('id', ParseIntPipe) id: number) {
    return this.svc.agentDetail(id);
  }

  @Post('agents')
  @ApiOperation({ summary: '创建 AI 顾问' })
  async createAgent(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    const r = await this.svc.createAgent(body);
    await this.audit.log(req, user.id, 'create_ai_agent', 'ai', String(r.id), body);
    return r;
  }

  @Put('agents/:id')
  @ApiOperation({ summary: '更新 AI 顾问' })
  async updateAgent(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    const r = await this.svc.updateAgent(id, body);
    await this.audit.log(req, user.id, 'update_ai_agent', 'ai', String(id), body);
    return r;
  }

  @Delete('agents/:id')
  @ApiOperation({ summary: '删除 AI 顾问' })
  async deleteAgent(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    const r = await this.svc.deleteAgent(id);
    await this.audit.log(req, user.id, 'delete_ai_agent', 'ai', String(id));
    return r;
  }

  // Messages
  @Get('messages')
  @ApiOperation({ summary: 'AI 对话记录' })
  listMessages(@Query() q: any) {
    return this.svc.listMessages(q);
  }

  // ==================== 增强的对话接口 ====================

  /**
   * 发送消息给 AI Agent（普通模式）
   */
  @Post('chat/:agentId/message')
  @ApiOperation({ summary: '发送消息给 AI Agent（普通模式）' })
  @ApiResponse({ status: 200, description: '返回完整 AI 回复' })
  async chatMessage(
    @Param('agentId') agentId: string,
    @Body() dto: { message: string },
    @Req() req: any,
    @CurrentUser() user?: any
  ) {
    return this.svc.chat(
      Number(agentId),
      dto.message,
      undefined,
      user?.id || req.user?.id,
      (req as any).userLanguage || 'zh-CN'
    );
  }

  /**
   * SSE 流式对话（实时推送文本块）
   */
  @Sse('chat/stream')
  @ApiOperation({ summary: 'SSE 流式对话' })
  @ApiResponse({ status: 200, description: '返回 Server-Sent Events 流' })
  async streamChat(
    @Query('agentId') agentId: string,
    @Query('message') message: string,
    @Req() req: any,
    @CurrentUser() user?: any
  ): Promise<Observable<any>> {
    const userId = user?.id || req.user?.id;

    return new Observable<MessageEvent>((subscriber) => {
      (async () => {
        try {
          const agent = await this.svc.getAgentById(Number(agentId));
          if (!agent) {
            subscriber.next({ type: 'error', data: { error: 'Agent 不存在' } });
            subscriber.complete();
            return;
          }

          // 发送开始事件
          subscriber.next({
            data: {
              event: 'start',
              data: { agentName: agent.name, model: agent.modelName || 'mock' },
            } as any,
          });

          // 使用流式聊天生成器
          for await (const event of this.svc.streamChatGenerator(
            Number(agentId),
            message,
            userId,
            (req as any).userLanguage || 'zh-CN'
          )) {
            subscriber.next({ data: event });
          }

          subscriber.complete();
        } catch (error) {
          subscriber.error(error);
        }
      })();
    });
  }

  /**
   * 获取可用 LLM 模型列表
   */
  @Get('models')
  @ApiOperation({ summary: '获取可用模型列表' })
  @ApiResponse({ status: 200, description: '返回已配置的 Provider 和模型' })
  async getModels() {
    return this.svc.getAvailableModels();
  }

  /**
   * 获取对话历史
   */
  @Get('history/:agentId')
  @ApiOperation({ summary: '获取对话历史' })
  @ApiResponse({ status: 200, description: '返回最近 N 轮对话' })
  async getHistory(
    @Param('agentId') agentId: string,
    @Query('limit') limit?: number,
    @CurrentUser() user?: any
  ) {
    return this.svc.getChatHistory(agentId, user?.id, limit || 20);
  }

  // Todos
  @Get('todos')
  @ApiOperation({ summary: 'AI Todo 列表' })
  listTodos(@Query() q: any) {
    return this.svc.listTodos(q);
  }

  // Knowledge
  @Get('knowledge')
  @ApiOperation({ summary: 'AI 知识库列表' })
  listKnowledge(@Query() q: any) {
    return this.svc.listKnowledge(q);
  }

  @Post('knowledge')
  @ApiOperation({ summary: '创建知识' })
  async createKnowledge(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    const r = await this.svc.createKnowledge(body);
    await this.audit.log(req, user.id, 'create_knowledge', 'ai', String(r.id), body);
    return r;
  }

  @Put('knowledge/:id')
  @ApiOperation({ summary: '更新知识' })
  async updateKnowledge(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    const r = await this.svc.updateKnowledge(id, body);
    await this.audit.log(req, user.id, 'update_knowledge', 'ai', String(id), body);
    return r;
  }

  @Delete('knowledge/:id')
  @ApiOperation({ summary: '删除知识' })
  async deleteKnowledge(
    @Param('id', ParseIntPipe) id: number,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    const r = await this.svc.deleteKnowledge(id);
    await this.audit.log(req, user.id, 'delete_knowledge', 'ai', String(id));
    return r;
  }

  @Get('stats')
  @ApiOperation({ summary: 'AI 统计' })
  stats() {
    return this.svc.stats();
  }

  @Get('quick-questions')
  @ApiOperation({ summary: 'AI 大脑快捷问题推荐' })
  quickQuestions(@Query('category') category?: string) {
    return this.svc.quickQuestions(category);
  }
}
