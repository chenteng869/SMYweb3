import { Controller, Get, Put, Body, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AiCardService } from './ai-card.service';
import { AuditService } from '../../common/audit.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('🤖 AI 名片')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('ai-card')
export class AiCardController {
  constructor(
    private readonly aiCardService: AiCardService,
    private readonly audit: AuditService
  ) {}

  @Get('dashboard/stats')
  @ApiOperation({ summary: 'AI 名片仪表盘统计' })
  @ApiResponse({ status: 200, description: '返回访问量、转化率等聚合数据' })
  async getDashboardStats() {
    return {
      data: await this.aiCardService.getDashboardStats(),
    };
  }

  @Get('analytics/overview')
  @ApiOperation({ summary: 'AI 名片分析总览' })
  @ApiResponse({ status: 200, description: '返回趋势、Top 名片等分析数据' })
  async getAnalyticsOverview() {
    return {
      data: await this.aiCardService.getAnalyticsOverview(),
    };
  }

  @Get('designer/templates')
  @ApiOperation({ summary: 'AI 名片设计模板列表' })
  @ApiResponse({ status: 200, description: '返回所有可用的名片模板' })
  async getTemplates() {
    return { data: await this.aiCardService.getTemplates() };
  }

  @Get('library')
  @ApiOperation({ summary: 'AI 名片素材库' })
  @ApiResponse({ status: 200, description: '返回素材库中的名片列表' })
  async getLibrary(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getLibrary(limit ? Number(limit) : undefined) };
  }

  @Get('library/stats')
  @ApiOperation({ summary: 'AI 名片素材库统计' })
  @ApiResponse({ status: 200, description: '返回素材库的统计指标' })
  async getLibraryStats() {
    return { data: await this.aiCardService.getLibraryStats() };
  }

  @Get('share')
  @ApiOperation({ summary: 'AI 名片分享记录' })
  @ApiResponse({ status: 200, description: '返回分享记录列表' })
  async getShareRecords(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getShareRecords(limit ? Number(limit) : undefined) };
  }

  @Get('share/logs')
  @ApiOperation({ summary: 'AI 名片分享日志' })
  @ApiResponse({ status: 200, description: '返回分享行为日志' })
  async getShareLogs(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getShareLogs(limit ? Number(limit) : undefined) };
  }

  // ===== Settings 全局设置 =====
  @Get('settings')
  @ApiOperation({ summary: '获取 AI 名片全局设置' })
  @ApiResponse({ status: 200, description: '返回当前生效的设置' })
  async getSettings() {
    return { data: await this.aiCardService.getSettings() };
  }

  @Put('settings')
  @ApiOperation({ summary: '更新 AI 名片全局设置' })
  @ApiResponse({ status: 200, description: '返回更新后的设置' })
  async updateSettings(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.aiCardService.updateSettings(body);
    await this.audit.log(req, userId, 'update_ai_card_settings', 'ai_card', 'global', body);
    return r;
  }
}
