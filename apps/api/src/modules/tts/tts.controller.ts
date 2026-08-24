import { Controller, Post, Get, Delete, Body, Query, Param, UseInterceptors } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { VolcengineTtsService } from './volcengine-tts.service';
import { SynthesizeDto, BatchSynthesizeDto } from './dto/synthesis.dto';

/**
 * TTS 语音合成控制器
 *
 * 提供 RESTful API 接口用于文本转语音功能，
 * 支持单次合成、批量合成、音色管理、任务查询等操作。
 */
@ApiTags('TTS 语音合成')
@Controller('tts')
export class TtsController {
  constructor(private readonly ttsService: VolcengineTtsService) {}

  /**
   * 单次语音合成
   */
  @Post('synthesize')
  @ApiOperation({ summary: '单次语音合成', description: '将文本转换为语音音频' })
  @ApiResponse({ status: 200, description: '合成成功，返回音频URL' })
  async synthesize(@Body() dto: SynthesizeDto) {
    return this.ttsService.synthesize(dto);
  }

  /**
   * 批量语音合成
   */
  @Post('batch')
  @ApiOperation({ summary: '批量语音合成', description: '多篇文章同时合成（AI电视新闻场景）' })
  @ApiResponse({ status: 200, description: '批量合成结果列表' })
  async batchSynthesize(@Body() dto: BatchSynthesizeDto) {
    return this.ttsService.batchSynthesize(dto.articles, dto.concurrency || 3);
  }

  /**
   * 获取可用音色列表
   */
  @Get('voices')
  @ApiOperation({ summary: '获取音色列表', description: '获取所有可用的TTS音色' })
  @ApiResponse({ status: 200, description: '音色列表' })
  async getVoices() {
    return this.ttsService.getVoiceList();
  }

  /**
   * 查询异步合成任务状态
   */
  @Get('task/:taskId')
  @ApiOperation({ summary: '查询任务状态', description: '查询异步合成任务的进度和结果' })
  @ApiResponse({ status: 200, description: '任务状态信息' })
  async getTaskStatus(@Param('taskId') taskId: string) {
    return this.ttsService.getSynthesisTask(taskId);
  }

  /**
   * 删除音频文件
   */
  @Delete('audio/:url(*)')
  @ApiOperation({ summary: '删除音频', description: '删除已合成的音频文件' })
  @ApiResponse({ status: 200, description: '删除结果' })
  async deleteAudio(@Param('url') url: string) {
    return this.ttsService.deleteAudio(url);
  }

  /**
   * 用量统计
   */
  @Get('stats')
  @ApiOperation({ summary: '用量统计', description: '获取TTS服务的月度用量统计' })
  @ApiResponse({ status: 200, description: '用量统计数据' })
  async getStats(@Query('month') month?: string) {
    return this.ttsService.getUsageStats(month);
  }

  /**
   * 获取缓存统计信息
   */
  @Get('cache/stats')
  @ApiOperation({ summary: '缓存统计', description: '获取语音缓存的使用情况' })
  @ApiResponse({ status: 200, description: '缓存统计信息' })
  async getCacheStats() {
    return this.ttsService.getCacheStats();
  }

  /**
   * 清除所有缓存
   */
  @Delete('cache')
  @ApiOperation({ summary: '清除缓存', description: '清除所有语音缓存' })
  @ApiResponse({ status: 200, description: '清除结果' })
  async clearCache() {
    this.ttsService.clearAllCache();
    return { success: true, message: '缓存已清除' };
  }

  /**
   * 获取并发状态
   */
  @Get('concurrency')
  @ApiOperation({ summary: '并发状态', description: '获取当前 TTS 任务的并发情况' })
  @ApiResponse({ status: 200, description: '并发状态信息' })
  async getConcurrencyStatus() {
    return this.ttsService.getConcurrencyStatus();
  }
}
