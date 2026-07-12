import {
  Controller,
  Get,
  Post,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { JwtAuthGuard, Public } from '../../common/guards/jwt-auth.guard';
import { DidService } from './did.service';
import { RegisterDidDto } from './dto/register-did.dto';

/**
 * DID 数字身份 API 控制器
 *
 * 提供 DID 身份的完整 RESTful 接口：
 * - 注册 / 查询 / 解析
 * - 钱包绑定与解绑（含签名验证）
 * - KYC 状态同步
 */
@ApiTags('🆔 DID 数字身份')
@Controller('did')
export class DidController {
  constructor(private readonly didService: DidService) {}

  /**
   * 注册新的 DID 身份
   * POST /api/did/register
   */
  @Post('register')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '注册 DID 数字身份' })
  @ApiResponse({ status: 201, description: 'DID 注册成功' })
  async register(@Body() dto: RegisterDidDto, @Request() req: any) {
    try {
      const userId = req.user?.userId || req.user?.sub || dto.userId;
      const result = await this.didService.register(
        userId,
        dto.primaryWallet,
        true // 默认同步到区块链
      );
      return { success: true, data: result, message: 'DID 注册成功' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取当前用户的 DID 信息
   * GET /api/did/me
   */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取当前用户 DID 信息' })
  async getMyDID(@Request() req: any) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      if (!userId) throw new Error('无法识别用户身份');

      // 通过 userId 查找 DID
      const didRecord = await this.didService.resolveDIDByUserId(userId);
      return { success: true, data: didRecord };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取当前用户的凭证列表
   * GET /api/did/my/credentials
   */
  @Get('my/credentials')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取当前用户凭证列表' })
  async getMyCredentials(@Request() req: any) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      if (!userId) throw new Error('无法识别用户身份');
      const credentials = await this.didService.getCredentialsByUserId(userId);
      return { success: true, data: credentials };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 颁发 SBT 风格凭证（数据库记录）
   * POST /api/did/issue-credential
   */
  @Post('issue-credential')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '颁发凭证' })
  async issueCredential(
    @Request() req: any,
    @Body()
    body: {
      type: string;
      data?: Record<string, any>;
      issuer?: string;
      expiryDays?: number;
    }
  ) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      if (!body.type) throw new Error('凭证类型不能为空');
      const result = await this.didService.issueCredential(
        userId,
        body.type,
        body.data || {},
        body.issuer,
        body.expiryDays
      );
      return { success: true, data: result, message: '凭证已颁发' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 绑定钱包地址
   * POST /api/did/bind-wallet
   */
  @Post('bind-wallet')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '绑定钱包到 DID 身份' })
  async bindWallet(
    @Request() req: any,
    @Body()
    body: {
      address: string;
      signature: string;
      role?: string; // primary/backup/payment
    }
  ) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      if (!body.address || !body.signature) {
        throw new Error('address 和 signature 不能为空');
      }

      const result = await this.didService.bindWallet(
        userId,
        body.address,
        body.signature,
        body.role || 'primary'
      );
      return { success: true, data: result, message: '钱包绑定成功' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 解绑钱包地址
   * DELETE /api/did/unbind-wallet
   */
  @Delete('unbind-wallet')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '解绑钱包地址' })
  async unbindWallet(@Request() req: any, @Body() body: { address: string }) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      if (!body.address) throw new Error('address 不能为空');

      const result = await this.didService.unbindWallet(userId, body.address);
      return result;
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 列出已绑定钱包列表
   * GET /api/did/wallets
   */
  @Get('wallets')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取已绑定钱包列表' })
  async listWallets(@Request() req: any) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      const wallets = await this.didService.listWallets(userId);
      return { success: true, data: wallets };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 根据 DID 标识符查询详情
   * GET /api/did/:did
   */
  @Get(':did')
  @Public()
  @ApiOperation({ summary: '查询 DID 详情' })
  async getDID(@Param('did') did: string) {
    try {
      const record = await this.didService.resolveDID(did);
      return { success: true, data: record };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 同步 KYC 状态到链上
   * POST /api/did/sync-kyc
   */
  @Post('sync-kyc')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '同步 KYC 状态并颁发 SBT 凭证' })
  async syncKycStatus(@Request() req: any, @Body() body: { kycStatus: string }) {
    try {
      const userId = req.user?.userId || req.user?.sub;
      if (!body.kycStatus) throw new Error('kycStatus 不能为空');

      const result = await this.didService.syncKycStatus(userId, body.kycStatus);
      return { success: true, data: result, message: 'KYC 状态同步完成' };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }

  /**
   * 获取 DID 审计日志
   * GET /api/did/:did/audit-log
   */
  @Get(':did/audit-log')
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: '获取 DID 操作审计日志' })
  async getAuditLog(
    @Param('did') did: string,
    @Query() query: { page?: number; limit?: number; action?: string }
  ) {
    try {
      const logs = await this.didService.getAuditLogs(
        did,
        query.page || 1,
        query.limit || 20,
        query.action
      );
      return { success: true, data: logs };
    } catch (error: any) {
      return { success: false, message: error.message };
    }
  }
}
