import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard, CurrentUser } from '../../common/guards/jwt-auth.guard';
import { SkipApiKey } from '../../common/guards/api-key.guard';

@ApiTags('📊 仪表盘')
@ApiBearerAuth()
@SkipApiKey()
@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private svc: DashboardService) {}

  @Get('stats')
  @ApiOperation({ summary: 'KPI 统计（全局管理端）' })
  stats() {
    return this.svc.stats();
  }

  @Get('me')
  @ApiOperation({ summary: '我的仪表盘（h5-app 首页）' })
  myDashboard(@CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    return this.svc.myDashboard(userId);
  }

  @Get('me/activities')
  @ApiOperation({ summary: '我的动态（h5-app 首页）' })
  myActivities(@CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    return this.svc.myActivities(userId);
  }

  @Get('recent-activities')
  @ApiOperation({ summary: '最近活动' })
  recent() {
    return this.svc.recentActivities();
  }

  @Get('chart-data')
  @ApiOperation({ summary: '图表数据(7天趋势)' })
  chart() {
    return this.svc.chartData();
  }
}
