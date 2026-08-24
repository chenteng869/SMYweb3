import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CommandService } from './command.service';
import { ResolveAlertDto } from './dto/resolve-alert.dto';

/**
 * 指挥台告警控制器
 *
 * 提供"大屏指挥台 → 实时告警"页所需的 4 个端点。
 * 复用 Notification 表，详见 CommandService 注释。
 */
@ApiTags('🖥️ 指挥台告警')
@ApiBearerAuth()
@Controller('command/alerts')
export class CommandController {
  constructor(private readonly svc: CommandService) {}

  /**
   * 分页列出告警
   * - 默认只返回 type∈{warning, error} 的通知
   * - 支持按 severity、acknowledged 过滤
   */
  @Get()
  @ApiOperation({
    summary: '告警列表（指挥台）',
    description: '基于 Notification 表，过滤 type∈{warning,error} 的告警条目',
  })
  @ApiResponse({ status: 200, description: '成功返回告警列表' })
  @ApiResponse({ status: 401, description: '未登录或登录已过期' })
  async list(
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string,
    @Query('severity') severity?: string,
    @Query('acknowledged') acknowledged?: string,
  ) {
    return this.svc.list({ page, pageSize, severity, acknowledged });
  }

  /** 未读告警计数（指挥台头部徽标） */
  @Get('unread')
  @ApiOperation({ summary: '未读告警数量' })
  @ApiResponse({ status: 200, description: '{ count: number }' })
  async unread() {
    return this.svc.unreadCount();
  }

  /** 认领告警（标记为已读） */
  @Post(':id/acknowledge')
  @ApiOperation({ summary: '认领告警（标记已读）' })
  @ApiResponse({ status: 200, description: '返回更新后的 notification 实体' })
  @ApiResponse({ status: 404, description: '告警不存在' })
  async acknowledge(@Param('id', ParseIntPipe) id: number) {
    return this.svc.acknowledge(id, null);
  }

  /**
   * 处理告警（标记已读 + 审计日志）
   * 当前无 resolved_* 字段，行为与 acknowledge 等价；
   * 语义通过 audit_log 区分（action=resolve_alert）。
   */
  @Post(':id/resolve')
  @ApiOperation({
    summary: '处理告警（标记已读 + 审计）',
    description: '当前实现与 acknowledge 等价；处理动作通过 audit_log 留痕',
  })
  @ApiResponse({ status: 200, description: '返回更新后的 notification 实体' })
  @ApiResponse({ status: 404, description: '告警不存在' })
  async resolve(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: ResolveAlertDto,
    @Req() req: any,
  ) {
    const userId =
      req?.user?.id != null
        ? Number(req.user.id)
        : typeof req?.user === 'number'
          ? req.user
          : null;
    return this.svc.resolve(id, userId, body, req);
  }
}
