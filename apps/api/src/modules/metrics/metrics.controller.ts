import { Controller, Get, Res } from '@nestjs/common';
import { Response } from 'express';
import { PrismaService } from '../../common/prisma.service';

@Controller('metrics')
export class MetricsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async getMetrics(@Res() res: Response) {
    const metrics: string[] = [];
    metrics.push('# HELP smy_users_total Total registered users');
    metrics.push('# TYPE smy_users_total gauge');

    try {
      const userCount = await this.prisma.user.count();
      metrics.push(`smy_users_total ${userCount}`);

      const companyCount = await this.prisma.company.count();
      metrics.push('# HELP smy_companies_total Total companies');
      metrics.push('# TYPE smy_companies_total gauge');
      metrics.push(`smy_companies_total ${companyCount}`);

      const orderCount = await this.prisma.order.count({ where: { status: 'COMPLETED' } });
      metrics.push('# HELP smy_orders_completed_total Completed orders');
      metrics.push('# TYPE smy_orders_completed_total counter');
      metrics.push(`smy_orders_completed_total ${orderCount}`);

      // Node.js 内置指标
      metrics.push('# HELP smy_node_memory_bytes Node memory usage');
      metrics.push('# TYPE smy_node_memory_bytes gauge');
      const memUsage = process.memoryUsage();
      metrics.push(`smy_node_memory_bytes{type="rss"} ${memUsage.rss}`);
      metrics.push(`smy_node_memory_bytes{type="heap_used"} ${memUsage.heapUsed}`);
      metrics.push(`smy_node_memory_bytes{type="heap_total"} ${memUsage.heapTotal}`);

      metrics.push('# HELP smy_process_uptime_seconds Process uptime in seconds');
      metrics.push('# TYPE smy_process_uptime_seconds counter');
      metrics.push(`smy_process_uptime_seconds ${Math.floor(process.uptime())}`);

      res.set('Content-Type', 'text/plain; version=0.0.4; charset=utf-8');
      res.status(200).send(metrics.join('\n') + '\n');
    } catch (err) {
      res.status(503).send('# ERROR collecting metrics\n');
    }
  }
}
