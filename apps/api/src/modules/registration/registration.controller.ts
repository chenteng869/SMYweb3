import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { RegistrationService } from './registration.service';
import { CurrentUser } from '../../common/guards/jwt-auth.guard';
import { RegistrationFsmService } from './registration-fsm.service';

@ApiTags('📋 注册管理')
@Controller('registration')
export class RegistrationController {
  constructor(
    private svc: RegistrationService,
    private fsm: RegistrationFsmService
  ) {}

  // ==================== 注册管理仪表盘 ====================

  @Get('dashboard')
  @ApiOperation({
    summary: '注册管理数据总览',
    description: '获取用户注册和企业认证的核心统计数据',
  })
  async getDashboard() {
    return this.svc.getDashboard();
  }

  // ==================== 用户注册管理 ====================

  @Get('users')
  @ApiOperation({ summary: '用户注册列表', description: '分页查询所有待审核/已处理的用户注册记录' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({ name: 'status', required: false, description: 'pending/approved/rejected' })
  @ApiQuery({ name: 'keyword', required: false })
  async getUsers(@Query() q: any) {
    return this.svc.getUsers(q);
  }

  @Get('users/:id')
  @ApiOperation({ summary: '用户注册详情' })
  getUserDetail(@Param('id') id: string) {
    return this.svc.getUserDetail(Number(id));
  }

  @Put('users/:id/approve')
  @ApiOperation({ summary: '审核通过用户' })
  approveUser(@Param('id') id: string) {
    return this.svc.approveUser(Number(id));
  }

  @Put('users/:id/reject')
  @ApiOperation({ summary: '拒绝用户注册' })
  rejectUser(@Param('id') id: string, @Body() body?: { reason?: string }) {
    return this.svc.rejectUser(Number(id), body?.reason);
  }

  // ==================== 企业注册管理 ====================

  @Get('companies')
  @ApiOperation({ summary: '企业注册列表', description: '分页查询所有待审核/已处理的企业认证申请' })
  @ApiQuery({ name: 'page', required: false, type: Number })
  @ApiQuery({ name: 'pageSize', required: false, type: Number })
  @ApiQuery({
    name: 'status',
    required: false,
    description: 'pending/reviewing/approved/rejected/suspended',
  })
  @ApiQuery({ name: 'keyword', required: false })
  async getCompanies(@Query() q: any) {
    return this.svc.getCompanies(q);
  }

  @Get('companies/:id')
  @ApiOperation({ summary: '企业注册详情' })
  getCompanyDetail(@Param('id') id: string) {
    return this.svc.getCompanyDetail(Number(id));
  }

  @Put('companies/:id/approve')
  @ApiOperation({ summary: '通过企业认证' })
  approveCompany(@Param('id') id: string) {
    return this.svc.approveCompany(Number(id));
  }

  @Put('companies/:id/reject')
  @ApiOperation({ summary: '拒绝企业认证' })
  rejectCompany(@Param('id') id: string, @Body() body?: { reason?: string }) {
    return this.svc.rejectCompany(Number(id), body?.reason);
  }

  // ==================== 国内注册 - 方案 ====================

  @Get('domestic/plans')
  @ApiOperation({ summary: '国内注册方案列表' })
  getDomesticPlans() {
    return this.svc.getDomesticPlans();
  }

  @Get('domestic/plans/:id')
  @ApiOperation({ summary: '国内注册方案详情' })
  getDomesticPlan(@Param('id') id: string) {
    return this.svc.getDomesticPlan(Number(id));
  }

  @Post('domestic/plans')
  @ApiOperation({ summary: '创建国内注册方案' })
  createDomesticPlan(@Body() body: any) {
    return this.svc.createDomesticPlan(body);
  }

  @Put('domestic/plans/:id')
  @ApiOperation({ summary: '更新国内注册方案' })
  updateDomesticPlan(@Param('id') id: string, @Body() body: any) {
    return this.svc.updateDomesticPlan(Number(id), body);
  }

  @Delete('domestic/plans/:id')
  @ApiOperation({ summary: '删除国内注册方案' })
  deleteDomesticPlan(@Param('id') id: string) {
    return this.svc.deleteDomesticPlan(Number(id));
  }

  // ==================== 国内注册 - 记录 ====================

  @Get('domestic/registrations')
  @ApiOperation({ summary: '国内注册记录列表(分页)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'search', required: false })
  getDomesticRegistrations(@Query() q: any) {
    return this.svc.getDomesticRegistrations(q);
  }

  @Get('domestic/registrations/:id')
  @ApiOperation({ summary: '国内注册记录详情' })
  getDomesticRegistration(@Param('id') id: string) {
    return this.svc.getDomesticRegistration(Number(id));
  }

  @Post('domestic/registrations')
  @ApiOperation({ summary: '发起国内注册申请' })
  createDomesticRegistration(@Body() body: any) {
    return this.svc.createDomesticRegistration(body);
  }

  @Put('domestic/registrations/:id')
  @ApiOperation({ summary: '更新国内注册进度/状态' })
  updateDomesticRegistration(@Param('id') id: string, @Body() body: any) {
    return this.svc.updateDomesticRegistration(Number(id), body);
  }

  @Get('domestic/stats')
  @ApiOperation({ summary: '国内注册统计' })
  getDomesticStats() {
    return this.svc.getDomesticStats();
  }

  // ==================== 海外注册 - 法域 ====================

  @Get('overseas/jurisdictions')
  @ApiOperation({ summary: '离岸法域列表' })
  getJurisdictions() {
    return this.svc.getJurisdictions();
  }

  @Get('overseas/jurisdictions/:id')
  @ApiOperation({ summary: '离岸法域详情' })
  getJurisdiction(@Param('id') id: string) {
    return this.svc.getJurisdiction(Number(id));
  }

  @Post('overseas/jurisdictions')
  @ApiOperation({ summary: '创建离岸法域' })
  createJurisdiction(@Body() body: any) {
    return this.svc.createJurisdiction(body);
  }

  @Put('overseas/jurisdictions/:id')
  @ApiOperation({ summary: '更新离岸法域' })
  updateJurisdiction(@Param('id') id: string, @Body() body: any) {
    return this.svc.updateJurisdiction(Number(id), body);
  }

  @Delete('overseas/jurisdictions/:id')
  @ApiOperation({ summary: '删除离岸法域' })
  deleteJurisdiction(@Param('id') id: string) {
    return this.svc.deleteJurisdiction(Number(id));
  }

  // ==================== 海外注册 - 记录 ====================

  @Get('overseas/registrations')
  @ApiOperation({ summary: '海外注册记录列表(分页)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'jurisdictionId', required: false })
  @ApiQuery({ name: 'userId', required: false })
  @ApiQuery({ name: 'search', required: false })
  getOverseasRegistrations(@Query() q: any) {
    return this.svc.getOverseasRegistrations(q);
  }

  // ==================== h5-app 终端用户视角：我的海外注册申请 ====================
  // 注意：必须声明在 'overseas/registrations/:id' 之前，否则 'my' 会被当成 :id 参数

  @Get('overseas/my')
  @ApiOperation({ summary: '我的海外公司注册记录（h5-app）' })
  getMyOverseasRegistrations(@Query() q: any, @CurrentUser() user: any) {
    return this.svc.getOverseasRegistrations({ ...q, userId: user.id });
  }

  @Post('overseas/apply')
  @ApiOperation({ summary: '提交海外公司注册申请（h5-app）' })
  async applyOverseasRegistration(@Body() body: any, @CurrentUser() user: any) {
    if (!body.jurisdictionCode) {
      throw new BadRequestException('缺少 jurisdictionCode（法域代码）');
    }
    if (!body.companyName) {
      throw new BadRequestException('缺少 companyName（公司名称）');
    }
    const jurisdiction = await this.svc.getJurisdictionByCode(body.jurisdictionCode);
    // packageType/chatContext 不是 OverseasRegistration 的真实字段，Prisma 会直接拒绝
    // 未声明字段，这里序列化进 notes；documents 序列化进 attachments
    const { jurisdictionCode, packageType, chatContext, documents, submittedAt, ...rest } = body;
    // 强制用当前登录用户的 id，不信任前端传来的 userId（防止越权伪造他人注册记录）
    const registration = await this.svc.createOverseasRegistration({
      ...rest,
      userId: user.id,
      jurisdictionId: jurisdiction.id,
      attachments: documents ? JSON.stringify(documents) : undefined,
      notes: JSON.stringify({ packageType, chatContext }),
      submittedAt: submittedAt ? new Date(submittedAt) : new Date(),
    });
    await this.fsm.submitOverseasApplication(registration.id, user.id);
    return this.svc.getOverseasRegistration(registration.id);
  }

  @Get('overseas/registrations/:id')
  @ApiOperation({ summary: '海外注册记录详情' })
  getOverseasRegistration(@Param('id') id: string) {
    return this.svc.getOverseasRegistration(Number(id));
  }

  @Post('overseas/registrations')
  @ApiOperation({ summary: '发起海外注册申请' })
  createOverseasRegistration(@Body() body: any) {
    return this.svc.createOverseasRegistration(body);
  }

  @Put('overseas/registrations/:id')
  @ApiOperation({ summary: '更新海外注册' })
  updateOverseasRegistration(@Param('id') id: string, @Body() body: any) {
    return this.svc.updateOverseasRegistration(Number(id), body);
  }

  @Get('overseas/stats')
  @ApiOperation({ summary: '海外注册统计' })
  getOverseasStats() {
    return this.svc.getOverseasStats();
  }

  // ==================== 隐私保护 ====================

  @Get('privacy/items')
  @ApiOperation({ summary: '隐私合规项列表' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'region', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'category', required: false })
  getPrivacyItems(@Query() q: any) {
    return this.svc.getPrivacyItems(q);
  }

  @Get('privacy/items/:id')
  @ApiOperation({ summary: '隐私合规项详情' })
  getPrivacyItem(@Param('id') id: string) {
    return this.svc.getPrivacyItem(Number(id));
  }

  @Post('privacy/items')
  @ApiOperation({ summary: '创建隐私合规项' })
  createPrivacyItem(@Body() body: any) {
    return this.svc.createPrivacyItem(body);
  }

  @Put('privacy/items/:id')
  @ApiOperation({ summary: '更新隐私合规项' })
  updatePrivacyItem(@Param('id') id: string, @Body() body: any) {
    return this.svc.updatePrivacyItem(Number(id), body);
  }

  @Delete('privacy/items/:id')
  @ApiOperation({ summary: '删除隐私合规项' })
  deletePrivacyItem(@Param('id') id: string) {
    return this.svc.deletePrivacyItem(Number(id));
  }

  @Get('privacy/stats')
  @ApiOperation({ summary: '隐私合规统计' })
  getPrivacyStats() {
    return this.svc.getPrivacyStats();
  }

  // ==================== 合同模板 ====================

  @Get('contracts/templates')
  @ApiOperation({ summary: '合同模板列表' })
  @ApiQuery({ name: 'type', required: false })
  @ApiQuery({ name: 'status', required: false })
  getTemplates(@Query() q: any) {
    return this.svc.getTemplates(q);
  }

  @Get('contracts/templates/:id')
  @ApiOperation({ summary: '合同模板详情' })
  getTemplate(@Param('id') id: string) {
    return this.svc.getTemplate(Number(id));
  }

  @Post('contracts/templates')
  @ApiOperation({ summary: '创建合同模板' })
  createTemplate(@Body() body: any) {
    return this.svc.createTemplate(body);
  }

  @Put('contracts/templates/:id')
  @ApiOperation({ summary: '更新合同模板' })
  updateTemplate(@Param('id') id: string, @Body() body: any) {
    return this.svc.updateTemplate(Number(id), body);
  }

  @Delete('contracts/templates/:id')
  @ApiOperation({ summary: '删除合同模板' })
  deleteTemplate(@Param('id') id: string) {
    return this.svc.deleteTemplate(Number(id));
  }

  // ==================== 合同实例 ====================

  @Get('contracts')
  @ApiOperation({ summary: '合同实例列表(分页)' })
  @ApiQuery({ name: 'page', required: false })
  @ApiQuery({ name: 'pageSize', required: false })
  @ApiQuery({ name: 'registrationType', required: false })
  @ApiQuery({ name: 'status', required: false })
  @ApiQuery({ name: 'templateId', required: false })
  getContracts(@Query() q: any) {
    return this.svc.getContracts(q);
  }

  @Get('contracts/:id')
  @ApiOperation({ summary: '合同实例详情' })
  getContract(@Param('id') id: string) {
    return this.svc.getContract(Number(id));
  }

  @Post('contracts')
  @ApiOperation({ summary: '从模板生成合同实例' })
  createContract(@Body() body: any) {
    return this.svc.createContract(body);
  }

  @Put('contracts/:id')
  @ApiOperation({ summary: '更新合同状态/签署' })
  updateContract(@Param('id') id: string, @Body() body: any) {
    return this.svc.updateContract(Number(id), body);
  }

  @Get('contracts/stats')
  @ApiOperation({ summary: '合同统计' })
  getContractStats() {
    return this.svc.getContractStats();
  }
}
