import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiResponse, ApiParam } from '@nestjs/swagger';
import { MyCardsService } from './my-cards.service';
import { JwtAuthGuard, CurrentUser } from '../../common/guards/jwt-auth.guard';

/**
 * h5-app 终端用户的「我的名片」路由，专为个人视角设计，
 * 跟后台管理视角的 /ai-card/* （仪表盘/分析/模板库）是两套完全不同的路由。
 */
@ApiTags('💳 我的名片')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('cards')
export class MyCardsController {
  constructor(private svc: MyCardsService) {}

  @Get('my')
  @ApiOperation({ summary: '我的名片' })
  my(@CurrentUser() user: any) {
    return this.svc.my(user.id);
  }

  @Put('my')
  @ApiOperation({ summary: '更新我的名片' })
  update(@Body() body: any, @CurrentUser() user: any) {
    return this.svc.update(user.id, body);
  }

  @Post('generate')
  @ApiOperation({ summary: '生成我的名片' })
  generate(@Body() body: any, @CurrentUser() user: any) {
    return this.svc.generate(user.id, body);
  }

  @Get('collection')
  @ApiOperation({ summary: '名片广场（公开名片列表）' })
  collection(@Query() q: any, @CurrentUser() user: any) {
    return this.svc.collection(user.id, q);
  }

  @Post(':id/exchange')
  @ApiOperation({ summary: '交换/查看名片' })
  exchange(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    return this.svc.exchange(user.id, id);
  }

  @Delete('collection/:id')
  @ApiOperation({ summary: '从名片广场移除收藏' })
  @ApiParam({ name: 'id', type: Number, description: '名片ID' })
  @ApiResponse({ status: 200, description: '移除成功' })
  @ApiResponse({ status: 404, description: '名片不存在' })
  remove(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: any) {
    return this.svc.removeFromCollection(user.id, id);
  }
}
