import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class SecurityService {
  private readonly logger = new Logger(SecurityService.name);

  // Feature flag 缓存
  private featureCache: Map<string, { value: boolean; expiresAt: number }> = new Map();
  private readonly CACHE_TTL_MS = 5000; // 5秒 TTL

  // 已泄露的 API Key 黑名单（#81）
  private static readonly COMPROMISED_API_KEYS = ['sk-fbabd9e1b71d46139cdc1587835a3231'];

  constructor(
    private configService: ConfigService,
    private prisma: PrismaService
  ) {}

  // ============================================================
  // #81: API Key 轮换检测
  // ============================================================

  /**
   * 检查 DeepSeek API Key 是否为已泄露的旧Key
   * @returns { isCompromised: boolean, keyPreview: string }
   */
  checkApiKeySafety(apiKey: string): { isCompromised: boolean; keyPreview: string } {
    const keyPreview = apiKey ? `${apiKey.slice(0, 8)}...${apiKey.slice(-4)}` : '(empty)';
    const isCompromised = SecurityService.COMPROMISED_API_KEYS.includes(apiKey);

    if (isCompromised) {
      this.logger.error(
        `[SECURITY #81] CRITICAL: 检测到已泄露的 API Key! ` +
          `Key Preview: ${keyPreview}. 请立即轮换 API Key!`
      );
    }

    return { isCompromised, keyPreview };
  }

  /**
   * 启动时检查环境变量中的敏感 Key
   * @param blockOnCompromised 如果检测到泄露 Key 是否阻止启动 (默认 false)
   */
  validateStartupKeys(blockOnCompromised: boolean = false): { safe: boolean; issues: string[] } {
    const issues: string[] = [];
    const keysToCheck = [
      { name: 'DEEPSEEK_API_KEY', envVar: 'DEEPSEEK_API_KEY' },
      { name: 'OPENAI_API_KEY', envVar: 'OPENAI_API_KEY' },
      { name: 'ANTHROPIC_API_KEY', envVar: 'ANTHROPIC_API_KEY' },
    ];

    for (const keyConfig of keysToCheck) {
      const keyValue = this.configService.get(keyConfig.envVar);
      if (!keyValue) continue;

      const result = this.checkApiKeySafety(keyValue);
      if (result.isCompromised) {
        issues.push(`${keyConfig.name} (${result.keyPreview}) 是已泄露的旧 Key`);
      }
    }

    if (issues.length > 0) {
      this.logger.warn(
        `[SECURITY #81] 启动安全检查发现 ${issues.length} 个问题:\n  - ${issues.join('\n  - ')}`
      );
    }

    if (blockOnCompromised && issues.length > 0) {
      throw new Error(`[SECURITY #81] 检测到已泄露的 API Key，启动被阻止。请修复后重试。`);
    }

    return { safe: issues.length === 0, issues };
  }

  // ============================================================
  // #86: CORS 白名单验证
  // ============================================================

  /**
   * 检查 origin 是否在 CORS 白名单中
   * 从环境变量 CORS_ORIGINS 读取允许的 origin 列表（逗号分隔）
   */
  isOriginAllowed(origin: string): boolean {
    const allowedOriginsStr = this.configService.get<string>('CORS_ORIGINS');
    if (!allowedOriginsStr || allowedOriginsStr === '*') return true; // 未配置则放行

    const allowedOrigins = allowedOriginsStr
      .split(',')
      .map((o) => o.trim())
      .filter((o) => o.length > 0);

    if (allowedOrigins.includes('*')) return true;

    // 精确匹配或通配符匹配
    return allowedOrigins.some((allowed) => {
      if (allowed === origin) return true;
      // 支持 *.example.com 格式
      if (allowed.startsWith('*.')) {
        const domain = allowed.slice(2);
        return origin.endsWith(`.${domain}`) || origin === domain;
      }
      return false;
    });
  }

  /** 获取配置的 CORS 白名单 */
  getCorsWhitelist(): string[] {
    const origins = this.configService.get<string>('CORS_ORIGINS');
    if (!origins) return ['*'];
    return origins
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
  }

  // ============================================================
  // #88: IP 白名单（后台管理）
  // ============================================================

  /**
   * 检查 IP 是否在管理后台白名单中
   * 从环境变量 ADMIN_ALLOWED_IPS 读取（逗号分隔）
   */
  isAdminIp(ip: string): boolean {
    const allowedIpsStr = this.configService.get<string>('ADMIN_ALLOWED_IPS');
    if (!allowedIpsStr) return true; // 未配置则放行（开发模式）

    const allowedIps = allowedIpsStr
      .split(',')
      .map((i) => i.trim())
      .filter((i) => i.length > 0);

    if (allowedIps.includes('*')) return true;

    // 支持 CIDR 格式的基础匹配（简化版：仅精确匹配和通配符）
    return allowedIps.some((allowed) => {
      if (allowed === ip) return true;
      // 支持 192.168.1.* 格式
      if (allowed.endsWith('.*')) {
        const prefix = allowed.slice(0, -1); // 去掉 *
        return ip.startsWith(prefix);
      }
      return false;
    });
  }

  /** 获取配置的管理后台 IP 白名单 */
  getAdminIpWhitelist(): string[] {
    const ips = this.configService.get<string>('ADMIN_ALLOWED_IPS');
    if (!ips) return ['*'];
    return ips
      .split(',')
      .map((i) => i.trim())
      .filter(Boolean);
  }

  // ============================================================
  // #90: Kill Switch / Feature Flag 快速关闭
  // ============================================================

  /**
   * 检查功能开关是否启用
   * 支持按 percentage/whitelist 灰度发布
   * 缓存结果 5 秒减少 DB 查询
   */
  async isFeatureEnabled(featureKey: string, context?: { userId?: number }): Promise<boolean> {
    // 1. 先检查缓存
    const cached = this.featureCache.get(featureKey);
    if (cached && Date.now() < cached.expiresAt) {
      return cached.value;
    }

    try {
      // 2. 从 feature_flags 表查询
      const flag = await this.prisma.featureFlag.findUnique({
        where: { key: featureKey },
      });

      if (!flag) {
        // 未找到记录默认启用（保守策略）
        this.setCache(featureKey, true);
        return true;
      }

      // 3. 如果全局关闭 → 直接返回 false
      if (!flag.enabled) {
        this.setCache(featureKey, false);
        return false;
      }

      // 4. 百分比灰度发布
      if (flag.percentage !== undefined && flag.percentage < 100) {
        if (context?.userId) {
          // 基于 userId 的确定性哈希
          const hash = this.simpleHash(context.userId.toString() + featureKey);
          const bucket = hash % 100;
          if (bucket >= flag.percentage) {
            this.setCache(featureKey, false);
            return false;
          }
        } else {
          // 无用户上下文时按百分比随机
          if (Math.random() * 100 >= flag.percentage) {
            this.setCache(featureKey, false);
            return false;
          }
        }
      }

      // 5. 白名单检查
      if (flag.whitelist && flag.whitelist.length > 0) {
        const whitelist =
          typeof flag.whitelist === 'string' ? JSON.parse(flag.whitelist) : flag.whitelist;

        if (context?.userId && !whitelist.includes(context.userId)) {
          this.setCache(featureKey, false);
          return false;
        }
      }

      this.setCache(featureKey, true);
      return true;
    } catch (err) {
      // DB 查询失败默认启用（容错策略）
      this.logger.warn(`[FeatureFlag] 查询功能开关 "${featureKey}" 失败: ${err.message}, 默认启用`);
      this.setCache(featureKey, true);
      return true;
    }
  }

  /** 清除指定功能的缓存 */
  clearFeatureCache(featureKey?: string): void {
    if (featureKey) {
      this.featureCache.delete(featureKey);
    } else {
      this.featureCache.clear();
    }
  }

  // ============================================================
  // 原有方法保留（向后兼容）
  // ============================================================

  getDashboardData() {
    return {
      timestamp: new Date().toISOString(),
      securityScore: 87,
      threatLevel: 4,
      threatLabel: '中风险',
      kpis: {
        blockedAttacksToday: 12847,
        activeThreats: 23,
        unpatchedVulnerabilities: 47,
        encryptionCoverage: 94.6,
        complianceRate: 96.2,
        activeConnections: 12847,
        requestsPerSecond: 3421,
      },
      threatDistribution: [
        { type: 'SQL 注入', count: 3247, percentage: 28.5 },
        { type: 'XSS 跨站脚本', count: 2156, percentage: 18.9 },
        { type: 'DDoS 攻击', count: 1876, percentage: 16.5 },
        { type: '暴力破解', count: 2453, percentage: 21.5 },
        { type: '钓鱼攻击', count: 1698, percentage: 14.9 },
      ],
      subsystemStatus: [
        { name: '用户认证系统', status: 'secure', score: 96 },
        { name: '支付网关', status: 'secure', score: 94 },
        { name: '数据库集群', status: 'warning', score: 78 },
        { name: 'API 服务层', status: 'secure', score: 91 },
        { name: '文件存储服务', status: 'warning', score: 72 },
        { name: '邮件系统', status: 'secure', score: 88 },
        { name: 'DNS 解析', status: 'secure', score: 95 },
        { name: 'CDN 边缘节点', status: 'secure', score: 93 },
        { name: '日志分析平台', status: 'critical', score: 45 },
        { name: '备份系统', status: 'secure', score: 90 },
        { name: '监控告警中心', status: 'secure', score: 97 },
        { name: '密钥管理服务(KMS)', status: 'secure', score: 99 },
      ],
      recentAttacks: [
        {
          time: '23:45',
          type: 'SQL注入',
          severity: 'critical',
          ip: '185.220.101.34',
          target: '/api/v2/users',
        },
        {
          time: '23:38',
          type: 'XSS攻击',
          severity: 'high',
          ip: '91.121.87.12',
          target: '/admin/dashboard',
        },
        {
          time: '23:22',
          type: 'DDoS',
          severity: 'critical',
          ip: '多源(1,247个IP)',
          target: '/api/gateway',
        },
        {
          time: '22:56',
          type: '暴力破解',
          severity: 'medium',
          ip: '45.33.32.156',
          target: '/auth/login',
        },
        {
          time: '22:41',
          type: '钓鱼尝试',
          severity: 'high',
          ip: '103.224.182.25',
          target: '/email/verify',
        },
      ],
      compliance: [
        { name: 'NIST Cybersecurity Framework', level: '完全合规', status: 'compliant', score: 96 },
        { name: 'ISO/IEC 27001:2022', level: '已认证', status: 'certified', score: 98 },
        { name: 'CISA 网络安全指令', level: '符合要求', status: 'compliant', score: 94 },
        { name: 'CIS Controls v8', level: '实施中 (IG1-IG3)', status: 'partial', score: 87 },
      ],
    };
  }

  getAlerts(query: { page: number; pageSize: number; severity?: string; status?: string }) {
    const allAlerts = [
      {
        id: 'IDS-001',
        timestamp: '2026-06-07 23:58:42',
        attackType: 'SQL注入',
        severity: 'critical',
        sourceIP: '185.220.101.34',
        targetURL: '/api/v2/users?order=ASC;DROP TABLE users--',
        status: 'blocked',
        country: '德国',
      },
      {
        id: 'IDS-002',
        timestamp: '2026-06-07 23:55:18',
        attackType: 'XSS跨站脚本',
        severity: 'high',
        sourceIP: '91.121.87.12',
        targetURL: '/admin/dashboard?name=<script>alert(1)</script>',
        status: 'blocked',
        country: '法国',
      },
      {
        id: 'IDS-003',
        timestamp: '2026-06-07 23:52:03',
        attackType: 'DDoS攻击',
        severity: 'critical',
        sourceIP: '多源(1,247个IP)',
        targetURL: '/api/gateway/auth',
        status: 'mitigated',
        country: '全球分布',
      },
      {
        id: 'IDS-004',
        timestamp: '2026-06-07 23:48:29',
        attackType: '暴力破解',
        severity: 'medium',
        sourceIP: '45.33.32.156',
        targetURL: '/auth/login (POST)',
        status: 'pending',
        country: '美国',
      },
      {
        id: 'IDS-005',
        timestamp: '2026-06-07 23:45:11',
        attackType: '路径遍历',
        severity: 'high',
        sourceIP: '198.98.54.78',
        targetURL: '/files/download?path=../../../etc/passwd',
        status: 'blocked',
        country: '巴拿马',
      },
      {
        id: 'IDS-006',
        timestamp: '2026-06-07 23:41:55',
        attackType: '命令注入',
        severity: 'critical',
        sourceIP: '172.67.182.99',
        targetURL: '/system/exec?cmd=cat /etc/shadow',
        status: 'blocked',
        country: '未知',
      },
      {
        id: 'IDS-007',
        timestamp: '2026-06-07 23:38:22',
        attackType: 'SSRF服务端请求伪造',
        severity: 'high',
        sourceIP: '103.224.182.25',
        targetURL: '/proxy?url=http://169.254.169.254/latest/meta-data/',
        status: 'pending',
        country: '澳大利亚',
      },
      {
        id: 'IDS-008',
        timestamp: '2026-06-07 23:35:08',
        attackType: 'CSRF跨站请求伪造',
        severity: 'medium',
        sourceIP: '194.163.132.8',
        targetURL: '/api/settings/update (POST)',
        status: 'reviewing',
        country: '冰岛',
      },
      {
        id: 'IDS-009',
        timestamp: '2026-06-07 23:30:44',
        attackType: 'XML外部实体注入',
        severity: 'high',
        sourceIP: '176.123.75.44',
        targetURL: '/api/import/xml',
        status: 'blocked',
        country: '俄罗斯',
      },
      {
        id: 'IDS-010',
        timestamp: '2026-06-07 23:25:17',
        attackType: 'HTTP请求走私',
        severity: 'critical',
        sourceIP: '89.248.167.131',
        targetURL: '/',
        status: 'mitigated',
        country: '荷兰',
      },
    ];

    let filtered = allAlerts;
    if (query.severity && query.severity !== 'all') {
      filtered = filtered.filter((a) => a.severity === query.severity);
    }
    if (query.status && query.status !== 'all') {
      filtered = filtered.filter((a) => a.status === query.status);
    }

    const start = (query.page - 1) * query.pageSize;
    const paged = filtered.slice(start, start + query.pageSize);

    return {
      data: paged,
      total: filtered.length,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  getFirewallRules(query: { direction?: string; action?: string }) {
    const rules = [
      {
        id: 'FW-001',
        name: '阻止已知恶意IP段',
        direction: '入站',
        protocol: 'TCP/UDP',
        portRange: '1-65535',
        action: '拒绝',
        priority: 100,
        enabled: true,
        hits: 89234,
      },
      {
        id: 'FW-002',
        name: '允许内部网络访问API',
        direction: '出站',
        protocol: 'HTTPS',
        portRange: '443',
        action: '允许',
        priority: 90,
        enabled: true,
        hits: 1245678,
      },
      {
        id: 'FW-003',
        name: '拦截SQL注入特征流量',
        direction: '入站',
        protocol: 'HTTP/HTTPS',
        portRange: '80,443',
        action: '拒绝+记录',
        priority: 95,
        enabled: true,
        hits: 12456,
      },
      {
        id: 'FW-004',
        name: '限制SSH暴力破解',
        direction: '入站',
        protocol: 'TCP',
        portRange: '22',
        action: '速率限制',
        priority: 85,
        enabled: true,
        hits: 3421,
      },
      {
        id: 'FW-005',
        name: '允许CDN回源流量',
        direction: '入站',
        protocol: 'TCP',
        portRange: '443',
        action: '允许',
        priority: 80,
        enabled: true,
        hits: 876543,
      },
      {
        id: 'FW-006',
        name: '阻断Tor出口节点',
        direction: '入站',
        protocol: 'ALL',
        portRange: '*',
        action: '拒绝',
        priority: 98,
        enabled: true,
        hits: 5678,
      },
      {
        id: 'FW-007',
        name: '记录可疑端口扫描',
        direction: '入站',
        protocol: 'TCP',
        portRange: '1-1024',
        action: '记录',
        priority: 70,
        enabled: true,
        hits: 12345,
      },
      {
        id: 'FW-008',
        name: '允许数据库复制流量',
        direction: '双向',
        protocol: 'TCP',
        portRange: '3306,5432',
        action: '允许',
        priority: 60,
        enabled: true,
        hits: 234567,
      },
      {
        id: 'FW-009',
        name: 'DDoS缓解 - SYN Flood',
        direction: '入站',
        protocol: 'TCP',
        portRange: '* (SYN)',
        action: '缓解',
        priority: 99,
        enabled: true,
        hits: 45678,
      },
      {
        id: 'FW-010',
        name: '阻止恶意User-Agent',
        direction: '入站',
        protocol: 'HTTP/HTTPS',
        portRange: '80,443',
        action: '拒绝',
        priority: 88,
        enabled: false,
        hits: 0,
      },
      {
        id: 'FW-011',
        name: '允许监控探针访问',
        direction: '入站',
        protocol: 'HTTP',
        portRange: '9090',
        action: '允许',
        priority: 50,
        enabled: true,
        hits: 172800,
      },
      {
        id: 'FW-012',
        name: '地理封锁 - 高风险国家',
        direction: '入站',
        protocol: 'ALL',
        portRange: '*',
        action: '拒绝',
        priority: 92,
        enabled: true,
        hits: 23456,
      },
    ];

    let filtered = rules;
    if (query.direction && query.direction !== '全部方向') {
      filtered = filtered.filter((r) => r.direction === query.direction);
    }
    if (query.action && query.action !== '全部动作') {
      filtered = filtered.filter((r) => r.action === query.action);
    }

    return {
      data: filtered.sort((a, b) => b.priority - a.priority),
      total: filtered.length,
      trafficStats: {
        totalRequests: 2847563,
        allowed: 2715184,
        blocked: 128479,
        pending: 3900,
      },
      blacklist: [
        {
          ip: '185.220.101.0/24',
          reason: '已知APT基础设施',
          addedBy: '自动威胁情报',
          expires: '永久',
          hits: 12456,
        },
        {
          ip: '91.121.87.12',
          reason: '持续SQL注入攻击源',
          addedBy: 'IDS自动标记',
          expires: '2026-09-06',
          hits: 8923,
        },
        {
          ip: '45.33.32.156',
          reason: '暴力破解攻击者',
          addedBy: '安全分析师 张三',
          expires: '2026-07-05',
          hits: 6543,
        },
        {
          ip: '198.98.54.78',
          reason: '路径遍历攻击源',
          addedBy: 'WAF自动拦截',
          expires: '永久',
          hits: 4321,
        },
        {
          ip: '89.248.167.131',
          reason: 'DDoS攻击参与节点',
          addedBy: 'SOAR自动化响应',
          expires: '2026-12-31',
          hits: 3210,
        },
        {
          ip: '176.123.75.44',
          reason: 'SSRF探测来源',
          addedBy: '安全分析师 李四',
          expires: '2026-08-02',
          hits: 2134,
        },
      ],
      whitelist: [
        {
          ip: '10.0.0.0/8',
          reason: '内部办公网络',
          addedBy: '网络管理员',
          expires: '永久',
          hits: 8976543,
        },
        {
          ip: '172.16.0.0/12',
          reason: '生产环境内网',
          addedBy: 'DevOps团队',
          expires: '永久',
          hits: 2345678,
        },
        {
          ip: '103.21.244.0/22',
          reason: 'Cloudflare CDN回源',
          addedBy: 'CDN管理员',
          expires: '永久',
          hits: 12345678,
        },
        {
          ip: '104.16.0.0/13',
          reason: 'Cloudflare Anycast',
          addedBy: 'CDN管理员',
          expires: '永久',
          hits: 9876543,
        },
        {
          ip: '169.254.169.254',
          reason: 'AWS元数据服务(受限)',
          addedBy: '云架构师',
          expires: '永久',
          hits: 172800,
        },
      ],
    };
  }

  triggerScan() {
    return {
      scanId: `SCAN-${Date.now()}`,
      status: 'started',
      message: '漏洞扫描任务已启动',
      startTime: new Date().toISOString(),
      estimatedDuration: '2h 15m',
      scanner: 'Nessus Pro v10.6.0',
      scanType: '全面扫描',
      targets: ['wopc.gov.ws', 'api.wopc.gov.ws', 'admin.wopc.gov.ws', '*.wopc.ws'],
    };
  }

  // ============================================================
  // 私有辅助方法
  // ============================================================

  private setCache(key: string, value: boolean): void {
    this.featureCache.set(key, {
      value,
      expiresAt: Date.now() + this.CACHE_TTL_MS,
    });
  }

  /** 简单字符串哈希（用于灰度发布的确定性分桶） */
  private simpleHash(str: string): number {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = (hash << 5) - hash + char;
      hash |= 0; // 转为 32-bit integer
    }
    return Math.abs(hash);
  }
}
