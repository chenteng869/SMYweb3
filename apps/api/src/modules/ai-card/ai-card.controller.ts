import { Controller, Get, Put, Body, Query, UseGuards, Req } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AiCardService } from './ai-card.service';
import { AuditService } from '../../common/audit.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';

/**
 * AI 卡片管理控制器（后台管理视角）
 *
 * - 仪表盘 / 分析 / 模板库 / 名片库 / 分享 / 设置
 * - 与 /cards/* (my-cards) 是两套不同路由
 */
@ApiTags('🎴 AI 卡片管理 (后台)')
@ApiBearerAuth()
@Controller('ai-card')
@UseGuards(JwtAuthGuard)
export class AiCardController {
  constructor(
    private readonly aiCardService: AiCardService,
    private readonly audit: AuditService
  ) {}

  @Get('dashboard/stats')
  @ApiOperation({ summary: 'AI 卡片仪表盘统计', description: '返回 AI 卡片的关键指标 (KPI) 概览' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getDashboardStats() {
    return {
      data: await this.aiCardService.getDashboardStats(),
    };
  }

  @Get('analytics/overview')
  @ApiOperation({ summary: 'AI 卡片分析总览', description: '返回深度分析数据，包括趋势、转化漏斗' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getAnalyticsOverview() {
    return {
      data: await this.aiCardService.getAnalyticsOverview(),
    };
  }

  @Get('designer/templates')
  @ApiOperation({ summary: '获取 AI 卡片模板列表', description: '返回设计器可用的全部模板' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getTemplates() {
    return { data: await this.aiCardService.getTemplates() };
  }

  @Get('library')
  @ApiOperation({ summary: '获取 AI 卡片库', description: '分页或按 limit 返回 AI 卡片素材库' })
  @ApiQuery({ name: 'limit', required: false, description: '返回条数上限' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getLibrary(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getLibrary(limit ? Number(limit) : undefined) };
  }

  @Get('library/stats')
  @ApiOperation({ summary: 'AI 卡片库统计', description: '返回素材库的使用统计信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getLibraryStats() {
    return { data: await this.aiCardService.getLibraryStats() };
  }

  @Get('share')
  @ApiOperation({ summary: '获取 AI 卡片分享记录', description: '返回用户分享 AI 卡片的记录' })
  @ApiQuery({ name: 'limit', required: false, description: '返回条数上限' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getShareRecords(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getShareRecords(limit ? Number(limit) : undefined) };
  }

  @Get('share/logs')
  @ApiOperation({ summary: '获取 AI 卡片分享日志', description: '返回每次分享的详细日志' })
  @ApiQuery({ name: 'limit', required: false, description: '返回条数上限' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getShareLogs(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getShareLogs(limit ? Number(limit) : undefined) };
  }

  // ===== Settings 全局设置 =====
  @Get('settings')
  @ApiOperation({ summary: '获取 AI 卡片全局设置', description: '返回 AI 卡片系统的全局配置' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getSettings() {
    return { data: await this.aiCardService.getSettings() };
  }

  @Put('settings')
  @ApiOperation({
    summary: '更新 AI 卡片全局设置',
    description: '更新 AI 卡片系统的全局配置，记录审计日志',
  })
  @ApiResponse({ status: 200, description: '更新成功' })
  async updateSettings(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.aiCardService.updateSettings(body);
    await this.audit.log(req, userId, 'update_ai_card_settings', 'ai_card', 'global', body);
    return r;
  }
}
