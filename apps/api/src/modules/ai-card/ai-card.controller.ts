import { Controller, Get, Put, Body, Query, UseGuards, Req } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AiCardService } from './ai-card.service';
import { AuditService } from '../../common/audit.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';

@Controller('ai-card')
@UseGuards(JwtAuthGuard)
export class AiCardController {
  constructor(
    private readonly aiCardService: AiCardService,
    private readonly audit: AuditService
  ) {}

  @Get('dashboard/stats')
  async getDashboardStats() {
    return {
      data: await this.aiCardService.getDashboardStats(),
    };
  }

  @Get('analytics/overview')
  async getAnalyticsOverview() {
    return {
      data: await this.aiCardService.getAnalyticsOverview(),
    };
  }

  @Get('designer/templates')
  async getTemplates() {
    return { data: await this.aiCardService.getTemplates() };
  }

  @Get('library')
  async getLibrary(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getLibrary(limit ? Number(limit) : undefined) };
  }

  @Get('library/stats')
  async getLibraryStats() {
    return { data: await this.aiCardService.getLibraryStats() };
  }

  @Get('share')
  async getShareRecords(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getShareRecords(limit ? Number(limit) : undefined) };
  }

  @Get('share/logs')
  async getShareLogs(@Query('limit') limit?: string) {
    return { data: await this.aiCardService.getShareLogs(limit ? Number(limit) : undefined) };
  }

  // ===== Settings 全局设置 =====
  @Get('settings')
  async getSettings() {
    return { data: await this.aiCardService.getSettings() };
  }

  @Put('settings')
  async updateSettings(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const r = await this.aiCardService.updateSettings(body);
    await this.audit.log(req, userId, 'update_ai_card_settings', 'ai_card', 'global', body);
    return r;
  }
}
