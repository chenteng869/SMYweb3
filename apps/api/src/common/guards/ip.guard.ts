import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

/**
 * IP 白名单/黑名单 Guard
 *
 * 功能：
 * 1. ADMIN_IP_WHITELIST 白名单校验（管理后台 API）
 * 2. IP_BLACKLIST 黑名单拦截（被封禁的 IP）
 * 3. Webhook 端点可单独配置白名单（PAYMENT_WEBHOOK_IPS）
 * 4. @Public() 路由自动跳过
 */
@Injectable()
export class IpGuard implements CanActivate {
  private readonly logger = new Logger(IpGuard.name);

  private whitelist: string[] = [];
  private blacklist: Set<string> = new Set();
  private webhookIps: string[] = [];

  constructor(
    private configService: ConfigService,
    private reflector: Reflector
  ) {
    this.loadConfig();
  }

  canActivate(context: ExecutionContext): boolean {
    // @Public() 跳过
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const ip = this.extractIp(request);
    const path = request.route?.path || request.url;

    // 1. 黑名单优先
    if (this.blacklist.has(ip)) {
      this.logger.warn(`[IpGuard] 被封IP访问被拒: ip=${ip}, path=${path}`);
      throw new ForbiddenException('IP_BANNED');
    }

    // 2. Webhook 端点使用独立白名单
    if (this.isWebhookPath(path)) {
      if (this.webhookIps.length > 0 && !this.webhookIps.includes(ip)) {
        this.logger.warn(`[IpGuard] Webhook IP不在白名单: ip=${ip}, path=${path}`);
        throw new ForbiddenException('WEBHOOK_IP_NOT_ALLOWED');
      }
      return true;
    }

    // 3. 管理 API 白名单（仅生产环境启用）
    if (this.isAdminPath(path) && process.env.NODE_ENV === 'production') {
      if (
        this.whitelist.length > 0 &&
        !this.whitelist.includes(ip) &&
        !this.whitelist.includes('*')
      ) {
        this.logger.warn(`[IpGuard] 管理API IP不在白名单: ip=${ip}, path=${path}`);
        throw new ForbiddenException('ADMIN_IP_NOT_ALLOWED');
      }
    }

    return true;
  }

  /** 提取真实 IP（支持反向代理） */
  private extractIp(request: any): string {
    const forwarded = request.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
      return forwarded.split(',')[0].trim();
    }
    return request.ip || request.socket?.remoteAddress || '0.0.0.0';
  }

  private isAdminPath(path: string): boolean {
    return /^\/api\/(v\d+\/)?(admin|system|security)/.test(path);
  }

  private isWebhookPath(path: string): boolean {
    return /webhook|payment\/callback|stripe/.test(path);
  }

  private loadConfig(): void {
    // ADMIN_IP_WHITELIST=1.2.3.4,5.6.7.8 或 * 表示全部允许
    const adminIps = this.configService.get<string>('ADMIN_IP_WHITELIST', '');
    this.whitelist = adminIps
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    // IP_BLACKLIST=1.1.1.1,2.2.2.2
    const blackIps = this.configService.get<string>('IP_BLACKLIST', '');
    blackIps
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .forEach((ip) => this.blacklist.add(ip));

    // PAYMENT_WEBHOOK_IPS=4.4.4.4 (Stripe webhook IPs)
    const webhookIps = this.configService.get<string>('PAYMENT_WEBHOOK_IPS', '');
    this.webhookIps = webhookIps
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    if (this.whitelist.length > 0) {
      this.logger.log(`[IpGuard] Admin whitelist loaded: ${this.whitelist.length} entries`);
    }
    if (this.blacklist.size > 0) {
      this.logger.log(`[IpGuard] Blacklist loaded: ${this.blacklist.size} entries`);
    }
  }
}
