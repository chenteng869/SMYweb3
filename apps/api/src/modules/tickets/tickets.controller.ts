import {
  Controller,
  Get,
  Post,
  Delete,
  Put,
  Body,
  Param,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { TicketsService } from './tickets.service';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { UpdateTicketDto } from './dto/update-ticket.dto';
import { CreateMessageDto } from './dto/create-message.dto';
import { QueryTicketDto } from './dto/query-ticket.dto';
import { JwtAuthGuard, CurrentUser } from '../../common/guards/jwt-auth.guard';

@ApiTags('工单系统 (Tickets)')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tickets')
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  // ============================================================
  // CRUD
  // ============================================================

  @Post()
  @ApiOperation({ summary: '创建工单', description: '用户提交新的工单' })
  async create(@Body() dto: CreateTicketDto, @CurrentUser() user: any) {
    const userId = typeof user?.id === 'number' ? user.id : Number(user);
    return this.ticketsService.create(userId, dto);
  }

  @Get()
  @ApiOperation({
    summary: '工单列表',
    description: '支持分页、筛选 status/category/priority/assigneeId、搜索 title',
  })
  async findAll(@Query() query: QueryTicketDto) {
    return this.ticketsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: '工单详情' })
  async findOne(@Param('id') id: string) {
    return this.ticketsService.findOne(id);
  }

  @Put(':id')
  @ApiOperation({ summary: '更新工单', description: '仅 admin/assignee 可更新 status' })
  async update(@Param('id') id: string, @Body() dto: UpdateTicketDto, @CurrentUser() user: any) {
    const operatorId = typeof user?.id === 'number' ? user.id : Number(user);
    const isAdmin = user?.role === 'admin' || user?.roles?.includes('admin') || false;
    return this.ticketsService.update(id, dto, operatorId, isAdmin);
  }

  // ============================================================
  // 留言
  // ============================================================

  @Post(':id/messages')
  @ApiOperation({ summary: '添加留言', description: '向工单添加新留言/回复' })
  async addMessage(
    @Param('id') id: string,
    @Body() dto: CreateMessageDto,
    @CurrentUser() user: any
  ) {
    const userId = typeof user?.id === 'number' ? user.id : Number(user);
    return this.ticketsService.addMessage(id, userId, dto);
  }

  @Get(':id/messages')
  @ApiOperation({ summary: '留言列表', description: '分页获取工单留言记录' })
  async getMessages(
    @Param('id') id: string,
    @Query('page') page?: string,
    @Query('pageSize') pageSize?: string
  ) {
    return this.ticketsService.getMessages(
      id,
      page ? Number(page) : 1,
      pageSize ? Number(pageSize) : 20
    );
  }

  // ============================================================
  // 关闭 & 分配
  // ============================================================

  @Post(':id/close')
  @ApiOperation({ summary: '关闭工单', description: '关闭工单并提交满意度评分 (1-5)' })
  async closeTicket(@Param('id') id: string, @Body() body: { satisfaction: number }) {
    return this.ticketsService.closeTicket(id, body.satisfaction);
  }

  @Post(':id/assign')
  @ApiOperation({ summary: '分配处理人', description: '将工单分配给指定处理人（需 admin 角色）' })
  async assignTicket(
    @Param('id') id: string,
    @Body() body: { assigneeId: number },
    @CurrentUser() user: any
  ) {
    const operatorId = typeof user?.id === 'number' ? user.id : Number(user);
    return this.ticketsService.assignTicket(id, body.assigneeId, operatorId);
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除工单', description: '删除指定工单及其留言记录' })
  async deleteTicket(@Param('id') id: string) {
    return this.ticketsService.delete(id);
  }
}
