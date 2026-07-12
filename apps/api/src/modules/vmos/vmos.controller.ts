import { Controller, Get, Post, Param, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { VmosService } from './vmos.service';
import { DeviceQueryDto } from './dto/vmos.dto';

/**
 * VMOS Cloud 云手机管理控制器
 *
 * 提供 SMYweb3 与 VMOS Cloud 云手机管理平台之间的 RESTful 接口，
 * 包括设备列表查询、详情获取、启停操作、状态监控等功能。
 */
@ApiTags('VMOS云手机')
@ApiBearerAuth('JWT')
@UseGuards(JwtAuthGuard)
@Controller('vmos')
export class VmosController {
  constructor(private readonly vmosService: VmosService) {}

  // ==================== 设备列表 ====================

  /**
   * 获取所有云手机设备列表
   */
  @Get('devices')
  @ApiOperation({ summary: '获取云手机设备列表', description: '支持分页和状态筛选' })
  async getDeviceList(@Query() query: DeviceQueryDto) {
    const result = await this.vmosService.getDeviceList(query as any);
    return {
      code: 200,
      message: '获取成功',
      data: result,
    };
  }

  // ==================== 设备详情 ====================

  /**
   * 获取单个设备详细信息
   */
  @Get('devices/:id')
  @ApiOperation({ summary: '获取设备详情', description: '根据设备ID查询单个云手机的详细信息' })
  async getDeviceDetail(@Param('id') deviceId: string) {
    const result = await this.vmosService.getDeviceDetail(deviceId);
    return {
      code: 200,
      message: '获取成功',
      data: result,
    };
  }

  // ==================== 设备控制 ====================

  /**
   * 启动指定云手机实例
   */
  @Post('devices/:id/start')
  @ApiOperation({ summary: '启动设备', description: '启动指定的云手机实例' })
  async startDevice(@Param('id') deviceId: string) {
    const result = await this.vmosService.startDevice(deviceId);
    return {
      code: 200,
      message: '启动指令已发送',
      data: result,
    };
  }

  /**
   * 停止指定云手机实例
   */
  @Post('devices/:id/stop')
  @ApiOperation({ summary: '停止设备', description: '停止指定的云手机实例' })
  async stopDevice(@Param('id') deviceId: string) {
    const result = await this.vmosService.stopDevice(deviceId);
    return {
      code: 200,
      message: '停止指令已发送',
      data: result,
    };
  }

  /**
   * 重启指定云手机实例
   */
  @Post('devices/:id/reboot')
  @ApiOperation({ summary: '重启设备', description: '重启指定的云手机实例' })
  async rebootDevice(@Param('id') deviceId: string) {
    const result = await this.vmosService.rebootDevice(deviceId);
    return {
      code: 200,
      message: '重启指令已发送',
      data: result,
    };
  }

  // ==================== 平台状态 ====================

  /**
   * 获取平台整体运行状态/健康信息
   */
  @Get('status')
  @ApiOperation({
    summary: '获取平台状态',
    description: '查询 VMOS Cloud 平台的整体健康状态和设备统计信息',
  })
  async getDeviceStatus() {
    const result = await this.vmosService.getDeviceStatus();
    return {
      code: 200,
      message: '获取成功',
      data: result,
    };
  }

  // ==================== 控制台地址 ====================

  /**
   * 获取 VMOS 控制台访问地址（带渠道参数）
   */
  @Get('console-url')
  @ApiOperation({
    summary: '获取控制台地址',
    description: '返回 VMOS Cloud 管理控制台的访问链接（含渠道参数）',
  })
  getConsoleUrl() {
    return this.vmosService.getConsoleUrl();
  }
}
