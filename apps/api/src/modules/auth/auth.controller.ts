import { Body, Controller, Get, Post, Req, Res, HttpCode } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { Response } from 'express';
import { AuthService } from './auth.service';
import { LoginProtectionService } from './login-protection.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { WalletLoginDto } from './dto/wallet-login.dto';
import { LoginByPhoneDto } from './dto/login-by-phone.dto';
import { Public, CurrentUser } from '../../common/guards/jwt-auth.guard';

const ACCOUNT_LOCK_SEC = 30 * 60; // 与 LoginProtectionService.ACCOUNT_LOCK_DURATION_SEC 保持一致
const HTTP_LOCKED = 423; // RFC 4918 WebDAV Locked

@ApiTags('🔐 认证管理')
@Controller('auth')
export class AuthController {
  constructor(
    private auth: AuthService,
    private loginProtection: LoginProtectionService
  ) {}

  @Public()
  @Post('login')
  @ApiOperation({ summary: '管理员登录' })
  @ApiHeader({
    name: 'Accept-Language',
    description: '用户语言偏好 (zh-CN / en-US)',
    required: false,
    example: 'zh-CN',
  })
  async login(@Body() dto: LoginDto, @Req() req: any, @Res() res: Response) {
    // 1. 检查账号/IP 是否被锁定
    const lockStatus = await this.loginProtection.isLocked(dto.username, req.ip);
    if (lockStatus.locked) {
      res.setHeader('Retry-After', String(lockStatus.retryAfterSec || ACCOUNT_LOCK_SEC));
      res.setHeader('X-Lock-Reason', lockStatus.reason || '');
      return res.status(HTTP_LOCKED).json({
        statusCode: HTTP_LOCKED,
        message: lockStatus.reason,
        error: 'Locked',
        retryAfterSec: lockStatus.retryAfterSec,
      });
    }

    try {
      const result = await this.auth.login(
        dto,
        req.ip,
        (req as any).userLanguage || 'zh-CN',
        req.headers['user-agent']
      );
      // 登录成功，清除失败计数
      await this.loginProtection.clearFailedAttempts(dto.username, req.ip);
      return res.json(result);
    } catch (error: any) {
      // 密码错误等认证失败，记录失败尝试
      const failResult = await this.loginProtection.recordFailedAttempt(dto.username, req.ip);
      if (failResult.locked) {
        res.setHeader('Retry-After', String(ACCOUNT_LOCK_SEC));
        return res.status(HTTP_LOCKED).json({
          statusCode: HTTP_LOCKED,
          message: failResult.reason,
          error: 'Locked',
          remainingAttempts: failResult.remainingAttempts,
        });
      }
      throw error;
    }
  }

  @Public()
  @Post('wallet-login')
  @ApiOperation({ summary: '钱包签名登录' })
  @ApiHeader({
    name: 'Accept-Language',
    description: '用户语言偏好 (zh-CN / en-US)',
    required: false,
    example: 'zh-CN',
  })
  walletLogin(@Body() dto: WalletLoginDto, @Req() req: any) {
    return this.auth.walletLogin(
      dto.walletAddress,
      dto.nonce,
      dto.signature,
      (req as any).userLanguage || 'zh-CN',
      req.ip,
      req.headers['user-agent']
    );
  }

  @Public()
  @Post('register')
  @ApiOperation({ summary: '手机号注册' })
  @ApiHeader({
    name: 'Accept-Language',
    description: '用户语言偏好 (zh-CN / en-US)',
    required: false,
    example: 'zh-CN',
  })
  register(@Body() dto: RegisterDto, @Req() req: any) {
    return this.auth.register(
      dto,
      req.ip,
      (req as any).userLanguage || 'zh-CN',
      req.headers['user-agent']
    );
  }

  @Public()
  @Post('sms/send-code')
  @ApiOperation({ summary: '发送注册验证码' })
  sendRegisterCode(@Body() body: { phone: string }, @Req() req: any) {
    return this.auth.sendRegisterCode(body.phone, (req as any).userLanguage || 'zh-CN');
  }

  @Public()
  @Post('sms/send-login-code')
  @ApiOperation({ summary: '发送登录验证码（已注册用户重新登录用）' })
  sendLoginCode(@Body() body: { phone: string }, @Req() req: any) {
    return this.auth.sendLoginCode(body.phone, (req as any).userLanguage || 'zh-CN');
  }

  @Public()
  @Post('login-by-phone')
  @ApiOperation({ summary: '手机验证码登录（h5-app 终端用户）' })
  @ApiHeader({
    name: 'Accept-Language',
    description: '用户语言偏好 (zh-CN / en-US)',
    required: false,
    example: 'zh-CN',
  })
  loginByPhone(@Body() dto: LoginByPhoneDto, @Req() req: any) {
    return this.auth.loginByPhone(
      dto.phone,
      dto.code,
      req.ip,
      (req as any).userLanguage || 'zh-CN',
      req.headers['user-agent']
    );
  }

  @Get('profile')
  @ApiOperation({ summary: '获取当前管理员信息' })
  profile(@CurrentUser() user: any) {
    return this.auth.profile(user.id);
  }

  @Post('logout')
  @ApiOperation({ summary: '退出登录' })
  @ApiHeader({
    name: 'Accept-Language',
    description: '用户语言偏好 (zh-CN / en-US)',
    required: false,
    example: 'zh-CN',
  })
  logout(@CurrentUser() user: any, @Req() req: any) {
    return this.auth.logout(user.id, req.ip, (req as any).userLanguage || 'zh-CN');
  }
}
