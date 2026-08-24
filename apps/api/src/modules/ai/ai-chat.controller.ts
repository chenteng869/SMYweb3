import { Body, Controller, Get, Post, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AiService } from './ai.service';
import { JwtAuthGuard, CurrentUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('🤖 AI 对话')
@ApiBearerAuth()
@Controller('ai')
export class AiChatController {
  constructor(private svc: AiService) {}

  /**
   * AI 对话 - 发送消息并获取回复
   * 支持多 LLM 路由（OpenAI/Anthropic/DeepSeek/Qwen）
   * Mock 模式下返回模拟响应
   */
  @Post('chat')
  @ApiOperation({ summary: 'AI对话' })
  async chat(
    @Body() body: { agentId?: string | number; message: string; history?: any[] },
    @CurrentUser() user?: any
  ) {
    const userId = user?.id;
    const result = await this.svc.chat(body.agentId, body.message, undefined, userId);
    return { success: true, data: result };
  }

  /**
   * 获取对话历史
   */
  @Get('history')
  @ApiOperation({ summary: '对话历史' })
  async getHistory(@Query('agentId') agentId?: string, @CurrentUser() user?: any) {
    const userId = user?.id;
    const result = await this.svc.listMessages({ agentId, userId });
    return { success: true, data: result };
  }
}
