import { Controller, Get, Post, Body, Query, UseGuards, Res, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiQuery } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { AcquisitionService } from './acquisition.service';
import {
  CollectDto,
  BatchCollectDto,
  ExportDto,
  ScheduleCollectionDto,
  PaginationDto,
} from './dto/acquisition.dto';

/**
 * 客户获取数据同步控制器
 *
 * 提供多平台客户采集、管理、导出等 REST API 接口
 * 所有接口需要 JWT 认证
 */
@ApiTags('🎯 客户获取(Acquisition)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('acquisition')
export class AcquisitionController {
  constructor(private readonly acquisitionService: AcquisitionService) {}

  /**
   * 单平台数据采集
   *
   * 从指定平台采集潜在客户线索数据
   * 支持平台：twitter、youtube、telegram、douyin、xiaohongshu
   */
  @Post('collect')
  @ApiOperation({
    summary: '单平台数据采集',
    description: '从指定社交平台采集潜在客户线索，支持多平台',
  })
  @ApiResponse({ status: 201, description: '采集完成，返回结果数据' })
  async collect(@Body() dto: CollectDto) {
    const result = await this.acquisitionService.collectFromPlatform(
      dto.platform,
      dto.query,
      dto.options
    );
    return {
      code: 200,
      message: '采集完成',
      data: result,
    };
  }

  /**
   * 批量多平台并行采集
   *
   * 同时从多个平台采集数据，自动并行执行
   */
  @Post('batch-collect')
  @ApiOperation({
    summary: '批量多平台并行采集',
    description: '并行从多个平台采集线索数据并汇总统计',
  })
  @ApiResponse({ status: 201, description: '批量采集完成，返回任务汇总与详情' })
  async batchCollect(@Body() dto: BatchCollectDto) {
    const results = await this.acquisitionService.collectBatch(
      dto.tasks.map((t) => ({
        platform: t.platform,
        query: t.query,
        options: t.options,
      }))
    );

    // 汇总统计
    const summary = {
      totalTasks: results.length,
      totalCollected: results.reduce((sum, r) => sum + r.collected, 0),
      totalNormalized: results.reduce((sum, r) => sum + r.normalized, 0),
      totalErrors: results.reduce((sum, r) => sum + r.errors.length, 0),
      totalDurationMs: results.reduce((sum, r) => sum + r.durationMs, 0),
    };

    return {
      code: 200,
      message: '批量采集完成',
      data: {
        summary,
        details: results,
      },
    };
  }

  /**
   * 获取客户获取统计仪表盘数据
   *
   * 返回采集总量、各平台分布、Top 线索、趋势图等统计数据
   */
  @Get('stats')
  @ApiOperation({
    summary: '获取采集统计仪表盘',
    description: '返回采集总量、平台分布、Top线索、趋势图',
  })
  @ApiQuery({ name: 'start', required: false, description: '起始日期 (YYYY-MM-DD)' })
  @ApiQuery({ name: 'end', required: false, description: '结束日期 (YYYY-MM-DD)' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getStats(@Query('start') start?: string, @Query('end') end?: string) {
    const dateRange = start || end ? { start: start || '', end: end || '' } : undefined;
    const stats = await this.acquisitionService.getAcquisitionStats(dateRange);

    return {
      code: 200,
      message: '获取成功',
      data: stats,
    };
  }

  /**
   * 分页查询线索列表
   *
   * 支持按平台、评分、关键词筛选，按评分降序排列
   */
  @Get('leads')
  @ApiOperation({ summary: '分页查询线索列表', description: '按平台、评分、关键词筛选线索' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getLeads(
    @Query() pagination: PaginationDto,
    @Query('platform') platform?: string,
    @Query('minScore') minScore?: number,
    @Query('search') search?: string
  ) {
    const result = await this.acquisitionService.getLeadsPaginated(
      pagination.page,
      pagination.pageSize,
      { platform, minScore, search }
    );

    return {
      code: 200,
      message: '获取成功',
      data: result,
    };
  }

  /**
   * 导出线索数据
   *
   * 支持 CSV 和 JSON 格式导出，可按条件过滤
   * 返回文件下载流
   */
  @Get('export')
  @ApiOperation({ summary: '导出线索数据', description: '支持 CSV/JSON 格式导出，可按条件过滤' })
  @ApiResponse({ status: 200, description: '返回文件下载流' })
  async exportLeads(@Query() dto: ExportDto, @Res({ passthrough: true }) res: Response) {
    const buffer = await this.acquisitionService.exportLeads(dto.filters || {}, dto.format);

    const filename = `acquisition_leads_${new Date().toISOString().slice(0, 10)}.${dto.format}`;
    const mimeType = dto.format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json';

    res.setHeader('Content-Type', mimeType);
    res.setHeader('Content-Disposition', `attachment; filename="${encodeURIComponent(filename)}"`);
    res.status(HttpStatus.OK);

    return buffer;
  }

  /**
   * 注册定时采集任务
   *
   * 设置周期性自动采集任务，支持 Cron 表达式配置
   */
  @Post('schedule')
  @ApiOperation({
    summary: '注册定时采集任务',
    description: '通过 Cron 表达式注册周期性自动采集任务',
  })
  @ApiResponse({ status: 201, description: '定时任务已注册' })
  async scheduleCollection(@Body() dto: ScheduleCollectionDto) {
    const jobId = await this.acquisitionService.scheduleCollection(
      dto.cronExpression,
      dto.config as unknown as Record<string, unknown> & { platforms?: string[]; query?: string },
      dto.timezone
    );

    return {
      code: 200,
      message: '定时任务已注册',
      data: { jobId },
    };
  }

  /**
   * 获取已注册的平台列表
   */
  @Get('platforms')
  @ApiOperation({ summary: '获取已注册平台列表', description: '返回采集系统支持的所有社交平台' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getPlatforms() {
    const platforms = this.acquisitionService.getAvailablePlatforms();
    return {
      code: 200,
      message: '获取成功',
      data: platforms,
    };
  }
}
