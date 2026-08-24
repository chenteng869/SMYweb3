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
  Req,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiTags, ApiOperation, ApiConsumes, ApiBody } from '@nestjs/swagger';
import { VideosService } from './videos.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';
import { AuditService } from '../../common/audit.service';
import { VideoUploadDto, TranscodeDto } from './dto/upload.dto';

@ApiTags('🎬 视频中心')
@Controller('videos')
export class VideosController {
  constructor(
    private svc: VideosService,
    private audit: AuditService
  ) {}

  // ==================== 现有 CRUD 端点（保留）====================

  @Get('list')
  @ApiOperation({ summary: '视频列表' })
  list(@Query() q: any) {
    return this.svc.list(q);
  }

  @Get('stats')
  @ApiOperation({ summary: '视频统计' })
  stats() {
    return this.svc.stats();
  }

  // 注意：categories 必须声明在 :id 之前，否则会被 :id 的 ParseIntPipe 拦截报错
  @Get('categories')
  @ApiOperation({ summary: '视频分类目录' })
  categories() {
    return this.svc.categories();
  }

  @Get(':id')
  @ApiOperation({ summary: '视频详情' })
  detail(@Param('id', ParseIntPipe) id: number) {
    return this.svc.detail(id);
  }

  @Get(':id/related')
  @ApiOperation({ summary: '相关视频推荐' })
  related(@Param('id', ParseIntPipe) id: number) {
    return this.svc.related(id);
  }

  @Post()
  @ApiOperation({ summary: '创建视频' })
  async create(@Body() body: any, @Req() req: any, @CurrentUser() user: any) {
    const r = await this.svc.create(body);
    await this.audit.log(req, user.id, 'create_video', 'videos', String(r.id), body);
    return r;
  }

  @Put(':id')
  @ApiOperation({ summary: '更新视频' })
  async update(
    @Param('id', ParseIntPipe) id: number,
    @Body() body: any,
    @Req() req: any,
    @CurrentUser() user: any
  ) {
    const r = await this.svc.update(id, body);
    await this.audit.log(req, user.id, 'update_video', 'videos', String(id), body);
    return r;
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除视频' })
  async delete(@Param('id', ParseIntPipe) id: number, @Req() req: any, @CurrentUser() user: any) {
    const r = await this.svc.delete(id);
    await this.audit.log(req, user.id, 'delete_video', 'videos', String(id));
    return r;
  }

  @Get(':id/comments')
  @ApiOperation({ summary: '视频评论' })
  comments(@Param('id', ParseIntPipe) id: number) {
    return this.svc.listComments(id);
  }

  // ==================== 新增：文件上传管道端点 ====================

  /**
   * POST /videos/upload - 上传视频文件（multipart/form-data）
   * 字段: file(视频文件), title, description, category, tags
   */
  @Post('upload')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: '上传视频' })
  @ApiBody({
    description: '视频文件上传',
    type: VideoUploadDto,
  })
  async uploadVideo(
    @UploadedFile() file: any,
    @Body() body: VideoUploadDto,
    @CurrentUser() user: any
  ) {
    if (!file) {
      throw new Error('请选择要上传的视频文件');
    }
    return this.svc.uploadVideo(file, user.id, {
      title: body.title,
      description: body.description,
      category: body.category,
      tags: body.tags,
    });
  }

  /**
   * POST /videos/:id/thumbnail - 单独上传封面图
   */
  @Post(':id/thumbnail')
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: '上传封面图' })
  async uploadThumbnail(
    @Param('id', ParseIntPipe) id: number,
    @UploadedFile() file: any,
    @CurrentUser() user: any
  ) {
    if (!file) {
      throw new Error('请选择要上传的封面图片');
    }
    return this.svc.uploadThumbnail(id, file, user.id);
  }

  /**
   * GET /videos/:id/play - 获取播放信息（含转码后的多清晰度URL）
   */
  @Get(':id/play')
  @ApiOperation({ summary: '获取播放信息' })
  async getPlayInfo(@Param('id', ParseIntPipe) id: number) {
    return this.svc.getPlayInfo(id);
  }

  /**
   * POST /videos/:id/transcode - 手动触发转码
   */
  @Post(':id/transcode')
  @ApiOperation({ summary: '手动触发转码' })
  async transcodeVideo(@Param('id', ParseIntPipe) id: number, @Body() body?: TranscodeDto) {
    let qualities: string[] | undefined;
    if (body?.qualities) {
      try {
        qualities = JSON.parse(body.qualities);
      } catch {
        qualities = [body.qualities];
      }
    }
    return this.svc.transcodeVideo(id, qualities);
  }

  /**
   * POST /videos/:id/like - 点赞
   */
  @Post(':id/like')
  @ApiOperation({ summary: '点赞视频' })
  async likeVideo(@Param('id', ParseIntPipe) id: number) {
    await this.svc.incrementStats(id, 'likes');
    return { success: true, message: '点赞成功' };
  }

  /**
   * POST /videos/:id/share - 分享计数
   */
  @Post(':id/share')
  @ApiOperation({ summary: '分享视频' })
  async shareVideo(@Param('id', ParseIntPipe) id: number) {
    await this.svc.incrementStats(id, 'shares');
    return { success: true, message: '分享成功' };
  }
}
