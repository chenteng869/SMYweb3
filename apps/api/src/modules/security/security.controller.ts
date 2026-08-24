import { Controller, Get, Post, Query } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiSecurity } from '@nestjs/swagger';
import { SecurityService } from './security.service';

@ApiTags('🛡️ 安全防御中心')
@Controller('security')
export class SecurityController {
  constructor(private readonly securityService: SecurityService) {}

  @Get('dashboard')
  @ApiOperation({ summary: '安全态势总览数据' })
  @ApiSecurity('bearer')
  getDashboard() {
    return this.securityService.getDashboardData();
  }

  @Get('alerts')
  @ApiOperation({ summary: '告警事件列表' })
  @ApiSecurity('bearer')
  getAlerts(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('severity') severity?: string,
    @Query('status') status?: string
  ) {
    return this.securityService.getAlerts({
      page: Number(page) || 1,
      pageSize: Number(pageSize) || 20,
      severity,
      status,
    });
  }

  @Get('firewall-rules')
  @ApiOperation({ summary: '防火墙规则列表' })
  @ApiSecurity('bearer')
  getFirewallRules(@Query('direction') direction?: string, @Query('action') action?: string) {
    return this.securityService.getFirewallRules({ direction, action });
  }

  @Post('scan')
  @ApiOperation({ summary: '触发漏洞扫描' })
  @ApiSecurity('bearer')
  triggerScan() {
    return this.securityService.triggerScan();
  }
}
