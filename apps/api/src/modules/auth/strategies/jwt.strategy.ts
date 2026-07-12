import { ExtractJwt, Strategy } from 'passport-jwt';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../common/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private prisma: PrismaService
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.get('JWT_SECRET') || 'wopc-super-secret-key-2026',
    });
  }

  async validate(payload: any) {
    // 管理员登录（/auth/login）签发的 token 不带 type 字段；
    // h5-app 终端用户（手机注册 /auth/register、钱包登录 /auth/wallet-login、
    // 手机验证码登录 /auth/login-by-phone）签发的 token 都带 type，查的是 User 表而不是 AdminUser 表。
    // 两套用户体系 id 空间完全独立，必须按 type 分流，否则终端用户 token 会被当成
    // 不存在的管理员账号直接 401（此前就是这个问题）。
    if (!payload.type) {
      const user = await this.prisma.adminUser.findUnique({
        where: { id: payload.sub },
        include: { role: true },
      });
      if (!user || !user.isActive) {
        throw new UnauthorizedException('账号已停用或不存在');
      }
      return {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        roleId: user.roleId,
        roleCode: user.role.code,
        roleName: user.role.name,
        permissions: user.role.permissions,
        userType: 'admin' as const,
        iat: payload.iat, // 供 JwtAuthGuard 做"强制下线"校验用
      };
    }

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || user.isBanned) {
      throw new UnauthorizedException('账号已停用或不存在');
    }
    return {
      id: user.id,
      name: user.name,
      phone: user.phone,
      email: user.email,
      avatar: user.avatar,
      kycStatus: user.kycStatus,
      dlcLevel: user.dlcLevel,
      language: user.language,
      userType: 'user' as const,
      iat: payload.iat,
    };
  }
}
