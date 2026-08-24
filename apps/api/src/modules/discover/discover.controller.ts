import { Controller, Get, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { DiscoverService } from './discover.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

@ApiTags('🧭 发现页')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('discover')
export class DiscoverController {
  constructor(private svc: DiscoverService) {}

  @Get('news')
  @ApiOperation({ summary: '资讯' })
  news() {
    return this.svc.news();
  }

  @Get('tourism')
  @ApiOperation({ summary: '旅游/考察信息' })
  tourism() {
    return this.svc.tourism();
  }

  @Get('live-schedule')
  @ApiOperation({ summary: '直播日程' })
  liveSchedule() {
    return this.svc.liveSchedule();
  }

  @Get('videos')
  @ApiOperation({ summary: '精选视频' })
  videos() {
    return this.svc.videos();
  }

  @Get('proposals')
  @ApiOperation({ summary: '解决方案推荐' })
  proposals() {
    return this.svc.proposals();
  }

  @Get('recommendations')
  @ApiOperation({ summary: '智能推荐（跨类型聚合）' })
  recommendations() {
    return this.svc.recommendations();
  }
}
