import { Controller, Get, Post, Body, Param, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { RegistrationFsmService } from './registration-fsm.service';
import { RegistrationStatus } from './registration-status.enum';
import { TransitionDto } from './dto/transition.dto';
import { JwtAuthGuard, CurrentUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('📋 注册状态机 (Registration FSM)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('registration')
export class RegistrationFsmController {
  constructor(private readonly fsmService: RegistrationFsmService) {}

  @Post(':id/transition')
  @ApiOperation({
    summary: '执行状态转换',
    description: '将注册记录从当前状态转换到目标状态（需符合状态机规则）',
  })
  async transition(@Param('id') id: string, @Body() dto: TransitionDto, @CurrentUser() user: any) {
    const operatorId = typeof user?.id === 'number' ? user.id : Number(user);
    return this.fsmService.transition(id, dto.toStatus, operatorId, dto.reason);
  }

  @Get(':id/status-history')
  @ApiOperation({ summary: '查看状态变更历史', description: '获取注册记录的完整状态转换历史' })
  async getStatusHistory(@Param('id') id: string) {
    return this.fsmService.getStatusHistory(id);
  }

  @Get(':id/valid-transitions')
  @ApiOperation({
    summary: '查看可转换的目标状态',
    description: '根据当前状态返回允许转换到的目标列表',
  })
  async getValidTransitions(@Param('id') id: string) {
    // 先查询当前状态
    const registration = await (this.fsmService as any).findRegistration(id);
    if (!registration) throw new Error(`注册记录 #${id} 不存在`);

    return {
      currentStatus: registration.status,
      validTransitions: this.fsmService.getValidTransitions(registration.status),
      isTerminal: this.fsmService.getValidTransitions(registration.status).length === 0,
    };
  }
}
