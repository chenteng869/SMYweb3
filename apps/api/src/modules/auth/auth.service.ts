import {
  Injectable,
  UnauthorizedException,
  NotFoundException,
  ConflictException,
  Logger,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'crypto';
import { PrismaService } from '../../common/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { WalletsService } from '../wallets/wallets.service';
import { SmsService } from '../sms/sms.service';
// import * as bcrypt from 'bcrypt';
import * as bcrypt from 'bcryptjs';
import { ethers } from 'ethers';

const I18N_ERRORS: Record<string, Record<string, string>> = {
  INVALID_CREDENTIALS: {
    'zh-CN': '用户名或密码错误',
    'en-US': 'Invalid username or password',
  },
  CODE_EXPIRED: {
    'zh-CN': '验证码错误或已过期',
    'en-US': 'Verification code is invalid or expired',
  },
  PHONE_EXISTS: {
    'zh-CN': '该手机号已注册',
    'en-US': 'This phone number is already registered',
  },
  PHONE_NOT_REGISTERED: {
    'zh-CN': '该手机号尚未注册，请先注册',
    'en-US': 'This phone number is not registered yet, please register first',
  },
  ACCOUNT_DISABLED: {
    'zh-CN': '账号已被禁用',
    'en-US': 'This account has been disabled',
  },
  LOGOUT_SUCCESS: {
    'zh-CN': '已退出登录',
    'en-US': 'Logged out successfully',
  },
};

function getI18nError(key: string, lang: string): string {
  return I18N_ERRORS[key]?.[lang] || I18N_ERRORS[key]?.['zh-CN'] || key;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private prisma: PrismaService,
    private jwt: JwtService,
    private walletsService: WalletsService,
    private smsService: SmsService
  ) {}

  /**
   * 登录成功后写入 UserSession + LoginHistory —— 这两张表之前从未被任何地方写入过，
   * 导致管理端"会话管理"页面永远是空的、"强制下线"无从下手。
   * 会话记录失败不应阻断登录本身，所以吞掉异常只记日志。
   */
  private async recordLogin(
    userId: number,
    userType: 'admin' | 'user',
    ip: string,
    userAgent: string | undefined,
    loginMethod: string
  ): Promise<void> {
    try {
      await this.prisma.userSession.create({
        data: {
          userId,
          userType,
          sessionId: randomUUID(),
          deviceType: this.detectDeviceType(userAgent),
          deviceName: userAgent?.slice(0, 200),
          ipAddress: ip || 'unknown',
          userAgent: userAgent?.slice(0, 500),
          expiresAt: new Date(Date.now() + 24 * 3600 * 1000), // 与 JWT_EXPIRES_IN 默认值一致
        },
      });
      await this.prisma.loginHistory.create({
        data: {
          userId,
          userType,
          loginMethod,
          ipAddress: ip || 'unknown',
          deviceInfo: userAgent?.slice(0, 200),
          status: 'success',
        },
      });
    } catch (error) {
      this.logger.warn(
        `[recordLogin] 会话记录写入失败（不影响登录）: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  private detectDeviceType(userAgent?: string): string {
    if (!userAgent) return 'api';
    const ua = userAgent.toLowerCase();
    if (/mobile|android|iphone/.test(ua)) return 'mobile';
    if (/ipad|tablet/.test(ua)) return 'tablet';
    if (/mozilla|chrome|safari|firefox|edge/.test(ua)) return 'desktop';
    return 'api';
  }

  async login(dto: LoginDto, ip: string, language: string = 'zh-CN', userAgent?: string) {
    const user = await this.prisma.adminUser.findUnique({
      where: { username: dto.username },
      include: { role: true },
    });
    if (!user || !user.isActive) {
      throw new UnauthorizedException(getI18nError('INVALID_CREDENTIALS', language));
    }
    const ok = await bcrypt.compare(dto.password, user.password);
    if (!ok) {
      throw new UnauthorizedException(getI18nError('INVALID_CREDENTIALS', language));
    }
    await this.prisma.adminUser.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date(), lastLoginIp: ip },
    });
    await this.prisma.auditLog.create({
      data: {
        userId: user.id,
        action: 'login',
        module: 'auth',
        method: 'POST',
        path: '/api/auth/login',
        ip,
        status: 'success',
        detail: JSON.stringify({ username: user.username }),
      },
    });
    const token = this.jwt.sign({ sub: user.id, username: user.username });
    await this.recordLogin(user.id, 'admin', ip, userAgent, 'password');
    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        roleId: user.roleId,
        roleCode: user.role.code,
        roleName: user.role.name,
        permissions: user.role.permissions,
        lastLoginAt: user.lastLoginAt,
        language: language,
      },
    };
  }

  async profile(userId: number) {
    const user = await this.prisma.adminUser.findUnique({
      where: { id: userId },
      include: { role: true },
    });
    if (!user) throw new UnauthorizedException();
    return {
      id: user.id,
      username: user.username,
      email: user.email,
      name: user.name,
      avatar: user.avatar,
      roleId: user.roleId,
      roleCode: user.role.code,
      roleName: user.role.name,
      permissions: user.role.permissions,
      lastLoginAt: user.lastLoginAt,
    };
  }

  async logout(userId: number, ip: string, language: string = 'zh-CN') {
    await this.prisma.auditLog.create({
      data: {
        userId,
        action: 'logout',
        module: 'auth',
        method: 'POST',
        path: '/api/auth/logout',
        ip,
        status: 'success',
      },
    });
    return { message: getI18nError('LOGOUT_SUCCESS', language) };
  }

  // --- 新增：钱包签名登录 ---
  async walletLogin(
    walletAddress: string,
    nonce: string,
    signature: string,
    language: string = 'zh-CN',
    ip?: string,
    userAgent?: string
  ) {
    // 1. 验证签名
    let recoveredAddress: string;
    try {
      recoveredAddress = ethers.verifyMessage(nonce, signature);
    } catch {
      throw new UnauthorizedException('INVALID_SIGNATURE_FORMAT');
    }
    if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
      throw new UnauthorizedException('SIGNATURE_ADDRESS_MISMATCH');
    }

    // 2. 验证 nonce
    const valid = await this.walletsService.consumeNonce(walletAddress, nonce);
    if (!valid) throw new UnauthorizedException('NONCE_INVALID_OR_EXPIRED');

    // 3. 查找或创建用户（H5 User 模型）
    let user = await this.prisma.user.findFirst({
      where: {
        walletAccounts: {
          some: { walletAddress: walletAddress.toLowerCase(), unlinkedAt: null },
        },
      },
    });

    // 如果用户不存在，创建一个新用户（openId 使用钱包地址）
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          openId: `wallet_${walletAddress.toLowerCase().slice(2, 12)}`,
          name: walletAddress.slice(0, 8) + '...' + walletAddress.slice(-4),
          inviteCode: `INV${Date.now().toString(36).toUpperCase()}`,
        },
      });
      // 自动绑定钱包
      await this.prisma.walletAccount.create({
        data: {
          userId: user.id,
          walletAddress: walletAddress.toLowerCase(),
          chainId: '1',
          walletType: 'metamask',
          role: 'primary',
          isPrimary: true,
        },
      });
    }

    // 4. 签发 JWT
    const token = this.jwt.sign({ sub: user.id, type: 'wallet', wallet: walletAddress });
    await this.recordLogin(user.id, 'user', ip || 'unknown', userAgent, 'wallet');

    // 注意：不要在这里再手动包一层 {success,data} —— 全局 TransformInterceptor
    // 已经会包一层，手动再包一层会导致前端拿到 res.data.data 的套娃结构
    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        didStatus: 'pending', // 前端跳转到 DID 注册页面
      },
    };
  }

  // --- 新增：手机号注册 ---
  async register(dto: RegisterDto, ip: string, language: string = 'zh-CN', userAgent?: string) {
    // 1. 验证短信验证码
    const codeValid = await this.smsService.verifyCode(dto.phone, dto.code, 'register');
    if (!codeValid) {
      throw new UnauthorizedException(getI18nError('CODE_EXPIRED', language));
    }

    // 2. 检查手机号是否已注册
    const existingUser = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });
    if (existingUser) {
      throw new ConflictException(getI18nError('PHONE_EXISTS', language));
    }

    // 3. 处理邀请码（如果提供）
    let invitedBy: number | undefined;
    if (dto.inviteCode) {
      const inviter = await this.prisma.user.findUnique({
        where: { inviteCode: dto.inviteCode },
      });
      if (inviter) {
        invitedBy = inviter.id;
      }
    }

    // 4. bcrypt hash 密码
    const hashedPassword = await bcrypt.hash(dto.password, 12);

    // 5. 创建 User 记录
    const user = await this.prisma.user.create({
      data: {
        openId: `phone_${dto.phone}`,
        phone: dto.phone,
        name: dto.name || `用户${dto.phone.slice(-4)}`,
        inviteCode: `INV${Date.now().toString(36).toUpperCase()}`,
        invitedBy,
        password: hashedPassword,
      },
    });

    // 6. 签发 JWT
    const token = this.jwt.sign({ sub: user.id, type: 'phone', phone: dto.phone });
    await this.recordLogin(user.id, 'user', ip, userAgent, 'register');

    // 7. 记录审计日志（userType='user' 标注这是 h5-app 终端用户，不是管理员）
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: user.id,
          userType: 'user',
          action: 'register',
          module: 'auth',
          method: 'POST',
          path: '/api/auth/register',
          ip,
          status: 'success',
          detail: JSON.stringify({ phone: dto.phone }),
        },
      });
    } catch {
      // 审计日志失败不应影响注册本身
    }

    // 注意：不要在这里再手动包一层 {success,data} —— 全局 TransformInterceptor
    // 已经会包一层，手动再包一层会导致前端拿到 res.data.data 的套娃结构，
    // 之前这个 bug 导致 Register.tsx 的 `res.token` 永远是 undefined，注册后无法自动登录跳转
    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        phone: user.phone,
        inviteCode: user.inviteCode,
        didStatus: 'pending',
      },
    };
  }

  // --- 发送注册验证码 ---
  async sendRegisterCode(phone: string, language: string = 'zh-CN') {
    return this.smsService.sendCode(phone, 'register', language);
  }

  // --- 发送登录验证码（已注册用户重新登录用，跟注册验证码是不同 scene，不能互相复用） ---
  async sendLoginCode(phone: string, language: string = 'zh-CN') {
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      throw new NotFoundException(getI18nError('PHONE_NOT_REGISTERED', language));
    }
    return this.smsService.sendCode(phone, 'login', language);
  }

  // --- 手机验证码登录（已注册的 h5-app 终端用户重新登录）---
  async loginByPhone(
    phone: string,
    code: string,
    ip: string,
    language: string = 'zh-CN',
    userAgent?: string
  ) {
    const codeValid = await this.smsService.verifyCode(phone, code, 'login');
    if (!codeValid) {
      throw new UnauthorizedException(getI18nError('CODE_EXPIRED', language));
    }
    const user = await this.prisma.user.findUnique({ where: { phone } });
    if (!user) {
      throw new NotFoundException(getI18nError('PHONE_NOT_REGISTERED', language));
    }
    if (!user.isActive || user.isBanned) {
      throw new UnauthorizedException(getI18nError('ACCOUNT_DISABLED', language));
    }

    const token = this.jwt.sign({ sub: user.id, type: 'phone', phone: user.phone });
    await this.recordLogin(user.id, 'user', ip, userAgent, 'sms');

    await this.prisma.user.update({ where: { id: user.id }, data: { lastActiveAt: new Date() } });
    try {
      await this.prisma.auditLog.create({
        data: {
          userId: user.id,
          userType: 'user',
          action: 'login_by_phone',
          module: 'auth',
          method: 'POST',
          path: '/api/auth/login-by-phone',
          ip,
          status: 'success',
          detail: JSON.stringify({ phone }),
        },
      });
    } catch {
      // 审计日志失败不应影响登录本身
    }

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        avatar: user.avatar,
        phone: user.phone,
        kycStatus: user.kycStatus,
        dlcLevel: user.dlcLevel,
        language: user.language,
      },
    };
  }
}
