import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseIntPipe,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ForbiddenException } from '@nestjs/common';
import { KycService } from './kyc.service';
import { JwtAuthGuard, Public, CurrentUser } from '../../common/guards/jwt-auth.guard';
import { CreateKycDto } from './dto/create-kyc.dto';
import { KycReviewDto } from './dto/kyc-review.dto';
import { KycWebhookDto } from './dto/kyc-webhook.dto';
import { SanctionsListService } from './aml/sanctions-list.service';

/**
 * KYC 身份认证控制器
 *
 * 提供身份验证（KYC）全流程 RESTful API：
 * - 发起认证 / 查询状态 / Webhook 回调
 * - 管理员人工审核 / AML 筛查结果查询
 *
 * 路由前缀: api/kyc
 */
@ApiTags('🛂 KYC 身份认证')
@ApiBearerAuth()
@Controller('kyc')
export class KycController {
  constructor(
    private readonly kycService: KycService,
    private readonly sanctionsList: SanctionsListService
  ) {}

  /**
   * 发起 KYC 认证流程
   *
   * 创建 KYC 记录并返回 Sumsub Access Token，
   * 前端使用该 Token 初始化 Sumsub WebSDK。
   */
  @UseGuards(JwtAuthGuard)
  @Post('start')
  @ApiOperation({ summary: '发起 KYC 认证' })
  async startVerification(@Body() dto: CreateKycDto, @CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const result = await this.kycService.startKycApplication(userId, dto.levelName, dto.didId);
    return { success: true, data: result };
  }

  /**
   * 查询当前用户 KYC 状态
   */
  @UseGuards(JwtAuthGuard)
  @Get('status')
  @ApiOperation({ summary: '查询 KYC 状态' })
  async getApplicantStatus(@CurrentUser() user: any) {
    // fix: ensure userId is extracted as number from JWT payload
    const userId = typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const result = await this.kycService.getKycStatus(userId);
    return { success: true, data: result };
  }

  @UseGuards(JwtAuthGuard)
  @Get('stats')
  @ApiOperation({ summary: '查询 KYC 管理统计' })
  async getAdminStats() {
    const result = await this.kycService.getAdminKycStats();
    return { success: true, data: result };
  }

  @UseGuards(JwtAuthGuard)
  @Get('pending')
  @ApiOperation({ summary: '查询待审核 KYC 列表' })
  async getPendingRecords(@Query() query: any) {
    const result = await this.kycService.getAdminKycRecords({
      bucket: 'pending',
      page: query.page ? Number(query.page) : 1,
      pageSize: query.pageSize ? Number(query.pageSize) : 20,
      search: query.search || '',
    });
    return { success: true, ...result };
  }

  @UseGuards(JwtAuthGuard)
  @Get('history')
  @ApiOperation({ summary: '查询已审核 KYC 历史' })
  async getHistoryRecords(@Query() query: any) {
    const result = await this.kycService.getAdminKycRecords({
      bucket: 'history',
      page: query.page ? Number(query.page) : 1,
      pageSize: query.pageSize ? Number(query.pageSize) : 20,
      search: query.search || '',
    });
    return { success: true, ...result };
  }

  /**
   * Sumsub Webhook 回调接口（公开，无需认证）
   *
   * 接收 Sumsub 平台的审核结果回调，
   * 更新 KYC 状态并触发后续流程（SBT 铸造、AML 筛查等）。
   */
  @Public()
  @Post('webhook')
  @ApiOperation({ summary: 'Sumsub Webhook 回调' })
  async handleWebhook(@Body() dto: KycWebhookDto, @Req() req: any) {
    // 从 webhook body 中解析 applicantId 和审核结果
    let payload: any;
    try {
      payload = JSON.parse(dto.rawBody);
    } catch {
      throw new Error('无效的 Webhook 载荷');
    }

    const applicantId = payload.applicantId || '';
    const reviewResult = payload.reviewResult || 'RED';
    const rejectionReason = payload.reviewRejectDesc || '';

    // 通过 applicantId 查找对应用户
    // （applicantId 在 startKycApplication 时存储在 resultHash 字段）
    // 这里简化处理：直接调用 handleKycCallback
    // 实际生产环境应通过 applicantId 反查 userId
    const result = await this.kycService.handleKycCallback((req.body as any)?.userId || 0, {
      reviewResult: reviewResult as any,
      rejectionReason: rejectionReason || undefined,
      applicantId: applicantId || undefined,
    });
    return { success: true, data: result };
  }

  /**
   * 管理员人工审核 KYC 申请
   */
  @UseGuards(JwtAuthGuard)
  @Put('review/:id')
  @ApiOperation({ summary: '管理员人工审核 KYC' })
  async reviewApplicant(
    @Param('id', ParseIntPipe) kycRecordId: number,
    @Body() dto: KycReviewDto,
    @CurrentUser() user: any
  ) {
    // fix: ensure reviewerId is extracted as number from JWT payload
    const reviewerId =
      typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const result = await this.kycService.adminReviewKyc(
      kycRecordId,
      dto.action as 'approve' | 'reject',
      reviewerId,
      dto.reason
    );
    return { success: true, data: result };
  }

  @UseGuards(JwtAuthGuard)
  @Put(':id/review')
  @ApiOperation({ summary: '管理员人工审核 KYC（兼容前端路由）' })
  async reviewApplicantCompat(
    @Param('id', ParseIntPipe) kycRecordId: number,
    @Body() dto: KycReviewDto,
    @CurrentUser() user: any
  ) {
    const reviewerId =
      typeof user?.id === 'number' ? user.id : typeof user === 'number' ? user : null;
    const result = await this.kycService.adminReviewKyc(
      kycRecordId,
      dto.action as 'approve' | 'reject',
      reviewerId,
      dto.reason
    );
    return { success: true, data: result };
  }

  /**
   * 查询 AML 筛查结果
   */
  @UseGuards(JwtAuthGuard)
  @Get('screening/:userId')
  @ApiOperation({ summary: '查询 AML 筛查结果' })
  async getScreeningResults(@Param('userId', ParseIntPipe) userId: number) {
    // AML 筛查结果通过 KycService 间接获取
    // 这里返回 KYC 状态信息（包含 riskLevel）
    const status = await this.kycService.getKycStatus(userId);
    const history = await this.kycService.getKycHistory(userId);
    return {
      success: true,
      data: {
        ...status,
        history,
      },
    };
  }

  /**
   * 触发制裁名单同步（OFAC SDN + UN Consolidated，仅管理员）
   * OFAC 全量下载约 5-6MB，视网络情况可能需要 1-2 分钟
   */
  @UseGuards(JwtAuthGuard)
  @Post('sanctions/sync')
  @ApiOperation({ summary: '同步制裁名单（管理员）' })
  async syncSanctionsList(@CurrentUser() user: any) {
    if (user?.userType !== 'admin') {
      throw new ForbiddenException('仅管理员可触发制裁名单同步');
    }
    return this.sanctionsList.syncAll();
  }

  /**
   * 查询制裁名单同步状态（最近一次同步时间/条数）
   */
  @UseGuards(JwtAuthGuard)
  @Get('sanctions/status')
  @ApiOperation({ summary: '制裁名单同步状态' })
  async getSanctionsSyncStatus() {
    return this.sanctionsList.getLastSyncStatus();
  }
}
