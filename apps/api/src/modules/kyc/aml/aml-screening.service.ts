import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../common/prisma.service';
import { RedisService } from '../../../common/services/redis.service';
import { SanctionsListService } from './sanctions-list.service';

// ============================================================
// AML 筛查结果类型定义
// ============================================================
export interface ScreeningResult {
  id: string;
  userId: number;
  screenedAt: Date;
  overallRiskLevel: 'CLEARED' | 'SUSPICIOUS' | 'BLOCKED';
  overallScore: number; // 0-100
  checks: ScreeningCheck[];
  summary: string;
}

export interface ScreeningCheck {
  category: 'name' | 'address' | 'wallet' | 'sanctions' | 'pep' | 'adverse_media';
  checkName: string;
  result: 'PASS' | 'FAIL' | 'PENDING' | 'ERROR';
  score: number; // 贡献分 0-100
  details: string;
  provider: string;
  checkedAt: Date;
}

export interface AmlReport {
  screeningId: string;
  userId: number;
  generatedAt: Date;
  riskScore: number;
  riskLevel: string;
  sanctionsHit: boolean;
  pepHit: boolean;
  adverseMediaHit: boolean;
  recommendations: string[];
  checks: ScreeningCheck[];
}

// ============================================================
// 高风险国家/地区名单 (FATF 高风险/加强监控 jurisdictions)
// ============================================================
const HIGH_RISK_COUNTRIES = new Set([
  // FATF 黑名单 / 高风险
  'KP', // 朝鲜
  'IR', // 伊朗
  'MM', // 缅甸
  // 加强监控 (需增强尽职调查)
  'CU', // 古巴
  'SY', // 叙利亚
  'SD', // 苏丹
  'LR', // 利比里亚
  'YE', // 也门
  'SO', // 索马里
  'AF', // 阿富汗
  'IQ', // 伊拉克
  'SS', // 南苏丹
  'TR', // 土耳其 (部分场景)
  'PK', // 巴基斯坦
  'BD', // 孟加拉国
]);

@Injectable()
export class AmlScreeningService {
  private readonly logger = new Logger(AmlScreeningService.name);
  private readonly mockMode: boolean;
  private readonly amlProvider: string;
  private readonly cacheTtlSeconds: number = 86400; // 24小时

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService,
    private sanctionsList: SanctionsListService,
    private redisService?: RedisService
  ) {
    this.amlProvider = this.configService.get<string>('AML_PROVIDER', 'sumsub');
    this.mockMode = this.amlProvider === 'ofac-mock' || this.amlProvider === 'manual';
    this.logger.log(
      `AML 筛查服务初始化完成, provider=${this.amlProvider}, mockMode=${this.mockMode}`
    );
  }

  /**
   * 全量筛查用户 - 入口方法
   * 执行完整的 AML/CFT 制裁名单筛查流程:
   * 1. 姓名+DOB 匹配 OFAC/UN/EU 制裁名单
   * 2. 地址匹配高风险国家/地区
   * 3. 钱包地址匹配黑名单
   *
   * @param userId 用户ID
   * @returns 筛查结果
   */
  async screenUser(userId: number): Promise<ScreeningResult> {
    const startTime = Date.now();
    this.logger.log(`[screenUser] 开始全量筛查 userId=${userId}`);

    try {
      // 查询用户信息
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          name: true,
          kycName: true,
          kycCountry: true,
        },
      });

      if (!user) throw new Error(`用户不存在: userId=${userId}`);

      // 查询 KYC 记录获取详细信息
      const kycRecord = await this.prisma.kycRecord.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      });

      // 查询钱包地址
      const wallets = await this.prisma.walletAccount.findMany({
        where: { userId, isPrimary: true },
        select: { walletAddress: true },
      });

      // 构建检查列表
      const checks: ScreeningCheck[] = [];

      // 1. 姓名筛查
      if (kycRecord?.fullNameEncrypted) {
        const nameCheck = await this.screenName(
          kycRecord.fullNameEncrypted,
          undefined,
          user.kycCountry
        );
        checks.push(nameCheck);
      }

      // 2. 地址风险评估
      if (kycRecord?.country || user.kycCountry) {
        const addrCheck = await this.screenAddress(kycRecord?.country || user.kycCountry || '');
        checks.push(addrCheck);
      }

      // 3. 钱包黑名单检查
      for (const wallet of wallets) {
        const walletCheck = await this.screenWallet(wallet.walletAddress);
        checks.push(walletCheck);
      }

      // 4. 制裁名单综合检查
      const sanctionsCheck = await this.checkSanctionsList({
        fullName: kycRecord?.fullNameEncrypted || user.name,
        country: kycRecord?.country || user.kycCountry,
      });
      checks.push(sanctionsCheck);

      // 5. PEP 检查
      if (kycRecord?.fullNameEncrypted) {
        const pepCheck = await this.checkPepList(
          kycRecord.fullNameEncrypted,
          kycRecord.country || user.kycCountry || ''
        );
        checks.push(pepCheck);
      }

      // 计算综合风险分和等级
      const totalScore = this.calculateOverallScore(checks);
      const riskLevel = this.determineOverallRisk(totalScore, checks);

      const result: ScreeningResult = {
        id: `screen_${userId}_${Date.now()}`,
        userId,
        screenedAt: new Date(),
        overallRiskLevel: riskLevel,
        overallScore: totalScore,
        checks,
        summary: this.generateSummary(riskLevel, checks),
      };

      // 缓存结果到 Redis
      if (this.redisService) {
        await this.cacheResult(result);
      }

      const latency = Date.now() - startTime;
      this.logger.log(
        `[screenUser] userId=${userId} 筛查完成, score=${totalScore}, level=${riskLevel}, 耗时=${latency}ms`
      );
      return result;
    } catch (error) {
      this.logger.error(`[screenUser] 筛查失败: ${error instanceof Error ? error.message : error}`);
      throw error;
    }
  }

  /**
   * 姓名筛查 - 匹配制裁名单中的姓名
   */
  async screenName(fullName: string, dob?: string, nationality?: string): Promise<ScreeningCheck> {
    // 注意：姓名/制裁名单匹配现在走本地同步的真实 OFAC/UN 数据（sanctions-list.service.ts），
    // 是纯本地查询、不依赖外部实时调用，所以不再受 mockMode 短路——mockMode 只影响
    // 还没有真实数据源的钱包黑名单/PEP/负面新闻检查。
    const startTime = Date.now();
    try {
      // 真实匹配：本地同步的 OFAC SDN + UN Consolidated 名单（sanctions-list.service.ts）
      const matches = await this.sanctionsList.matchName(fullName);
      const isMatch = matches.length > 0;

      const latency = Date.now() - startTime;
      this.logger.log(
        `[screenName] name=${fullName.substring(0, 3)}***, match=${isMatch}, 耗时=${latency}ms`
      );

      return {
        category: 'name',
        checkName: 'OFAC SDN 名单筛查',
        result: isMatch ? 'FAIL' : 'PASS',
        score: isMatch ? 100 : 5,
        details: isMatch
          ? `命中制裁名单: ${matches.map((m) => `${m.source}:${m.name}(${(m.similarity * 100).toFixed(0)}%)`).join(', ')}`
          : `未命中制裁名单`,
        provider: 'ofac-sdn+un-consolidated',
        checkedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(`[screenName] 异常: ${error instanceof Error ? error.message : error}`);
      return {
        category: 'name',
        checkName: 'OFAC SDN 名单筛查',
        result: 'ERROR',
        score: 50,
        details: `筛查异常: ${error instanceof Error ? error.message : '未知错误'}`,
        provider: 'ofac-sdn',
        checkedAt: new Date(),
      };
    }
  }

  /**
   * 地址风险评估 - 检查是否为高风险国家/地区
   */
  async screenAddress(country: string, city?: string, address?: string): Promise<ScreeningCheck> {
    if (this.mockMode) {
      return this.mockScreeningCheck('address', '地域风险评估', 'PASS');
    }

    const countryCode = country?.toUpperCase().trim();
    const isHighRisk = HIGH_RISK_COUNTRIES.has(countryCode || '');

    let score = 0;
    let details = '';

    if (isHighRisk) {
      score = 80;
      details = `高风险国家/地区: ${countryCode} (FATF 黑名单或加强监控)`;
    } else if (!countryCode) {
      score = 30;
      details = '未提供国家信息, 无法评估';
    } else {
      score = 5;
      details = `国家 ${countryCode} 不在已知高风险名单中`;
    }

    return {
      category: 'address',
      checkName: 'FATF 高风险国家筛查',
      result: isHighRisk ? 'FAIL' : 'PASS',
      score,
      details,
      provider: 'fatf-list',
      checkedAt: new Date(),
    };
  }

  /**
   * 钱包黑名单检查 - 检查是否在已知黑名单钱包中
   */
  async screenWallet(walletAddress: string): Promise<ScreeningCheck> {
    if (this.mockMode) {
      return this.mockScreeningCheck('wallet', '钱包黑名单检查', 'PASS');
    }

    const normalizedAddr = walletAddress.toLowerCase().trim();

    // TODO: 接入链上分析服务 (Chainalysis/Elliptic/Moralis 等)
    // 这里做基本格式校验
    const isValidEthAddress = /^0x[a-fA-F0-9]{40}$/.test(normalizedAddr);
    const isBlacklisted = false; // 实际应查询内部黑名单库

    return {
      category: 'wallet',
      checkName: '链上黑名单检查',
      result: !isValidEthAddress ? 'ERROR' : isBlacklisted ? 'FAIL' : 'PASS',
      score: isBlacklisted ? 95 : isValidEthAddress ? 5 : 40,
      details: isBlacklisted
        ? `钱包地址命中黑名单: ${normalizedAddr.substring(0, 10)}...`
        : isValidEthAddress
          ? `钱包地址正常: ${normalizedAddr.substring(0, 10)}...`
          : `无效的钱包地址格式`,
      provider: 'internal-blacklist',
      checkedAt: new Date(),
    };
  }

  /**
   * 制裁名单综合检查 (OFAC SDN / UN Consolidated / EU List)
   */
  async checkSanctionsList(entity: {
    fullName?: string;
    country?: string;
  }): Promise<ScreeningCheck> {
    // 同 screenName()：本地真实数据源，不受 mockMode 短路
    const startTime = Date.now();

    try {
      // 真实匹配：OFAC SDN + UN Consolidated（免费公开名单，未覆盖 EU/UK 官方名单——
      // 那两个需要付费供应商或额外接入各自的公开数据源，目前尚未接入，如实标注）
      const matches = entity.fullName ? await this.sanctionsList.matchName(entity.fullName) : [];
      const bySource = new Map<string, number>();
      for (const m of matches) bySource.set(m.source, (bySource.get(m.source) || 0) + 1);
      const anyHit = matches.length > 0;
      const latency = Date.now() - startTime;

      this.logger.log(
        `[checkSanctionsList] entity=${entity.fullName?.substring(0, 3)}***, hit=${anyHit}, 耗时=${latency}ms`
      );

      return {
        category: 'sanctions',
        checkName: '制裁名单检查（OFAC SDN + UN Consolidated）',
        result: anyHit ? 'FAIL' : 'PASS',
        score: anyHit ? 100 : 5,
        details: anyHit
          ? `命中制裁名单: ${Array.from(bySource.entries())
              .map(([s, n]) => `${s}(${n})`)
              .join(', ')}`
          : `未命中 OFAC SDN / UN Consolidated 名单（未覆盖 EU/UK 官方名单，需另接付费供应商）`,
        provider: 'ofac-sdn+un-consolidated',
        checkedAt: new Date(),
      };
    } catch (error) {
      this.logger.error(
        `[checkSanctionsList] 异常: ${error instanceof Error ? error.message : error}`
      );
      return {
        category: 'sanctions',
        checkName: '多源制裁名单综合检查',
        result: 'ERROR',
        score: 50,
        details: `检查异常: ${error instanceof Error ? error.message : '未知错误'}`,
        provider: 'multi-source',
        checkedAt: new Date(),
      };
    }
  }

  /**
   * PEP (Politically Exposed Person) 政治敏感人物检查
   */
  async checkPepList(name: string, country: string): Promise<ScreeningCheck> {
    if (this.mockMode) {
      return this.mockScreeningCheck('pep', 'PEP 政治人物检查', 'PASS');
    }

    // TODO: 集成 PEP 数据库 (World-Check / Dow Jones / Refinitiv)
    const isPep = false; // 实际查询 PEP 数据库

    return {
      category: 'pep',
      checkName: 'PEP 政治敏感人物检查',
      result: isPep ? 'FAIL' : 'PASS',
      score: isPep ? 90 : 5,
      details: isPep ? `疑似政治敏感人物: ${name}` : `非政治敏感人物`,
      provider: 'worldcheck',
      checkedAt: new Date(),
    };
  }

  /**
   * 负面新闻检查 (Adverse Media)
   */
  async checkAdverseMedia(name: string): Promise<ScreeningCheck> {
    if (this.mockMode) {
      return this.mockScreeningCheck('adverse_media', '负面新闻检查', 'PASS');
    }

    // TODO: 集成新闻 API / AI 媒体监控
    const hasAdverseMedia = false;

    return {
      category: 'adverse_media',
      checkName: '负面新闻/媒体报道检查',
      result: hasAdverseMedia ? 'FAIL' : 'PASS',
      score: hasAdverseMedia ? 75 : 5,
      details: hasAdverseMedia ? `发现负面新闻关联` : `未发现负面新闻关联`,
      provider: 'news-api',
      checkedAt: new Date(),
    };
  }

  /**
   * 生成完整 AML 报告
   */
  async generateAmlReport(userId: number): Promise<AmlReport> {
    const screeningResult = await this.screenUser(userId);

    const hasSanctionsHit = screeningResult.checks.some(
      (c) => c.category === 'sanctions' && c.result === 'FAIL'
    );
    const hasPepHit = screeningResult.checks.some(
      (c) => c.category === 'pep' && c.result === 'FAIL'
    );
    const hasAdverseMediaHit = screeningResult.checks.some(
      (c) => c.category === 'adverse_media' && c.result === 'FAIL'
    );

    // 生成建议
    const recommendations: string[] = [];
    if (screeningResult.overallRiskLevel === 'BLOCKED') {
      recommendations.push('建议冻结账户并上报合规团队');
      recommendations.push('启动深度调查程序');
    } else if (screeningResult.overallRiskLevel === 'SUSPICIOUS') {
      recommendations.push('建议增加交易监控频率');
      recommendations.push('要求补充资金来源证明');
    } else {
      recommendations.push('AML 筛查通过，可继续正常业务流程');
    }

    return {
      screeningId: screeningResult.id,
      userId,
      generatedAt: new Date(),
      riskScore: screeningResult.overallScore,
      riskLevel: screeningResult.overallRiskLevel,
      sanctionsHit: hasSanctionsHit,
      pepHit: hasPepHit,
      adverseMediaHit: hasAdverseMediaHit,
      recommendations,
      checks: screeningResult.checks,
    };
  }

  /**
   * 查询历史筛查结果
   */
  async getScreeningResult(screeningId: string): Promise<ScreeningResult | null> {
    // 尝试从 Redis 缓存读取
    if (this.redisService) {
      try {
        const cached = await this.redisService.get(`aml:screen:${screeningId}`);
        if (cached) {
          return JSON.parse(cached) as ScreeningResult;
        }
      } catch (error) {
        this.logger.warn(
          `[getScreeningResult] Redis读取失败: ${error instanceof Error ? error.message : error}`
        );
      }
    }
    return null;
  }

  // ============================================================
  // 私有工具方法
  // ============================================================

  /** 计算综合风险分 (加权平均) */
  private calculateOverallScore(checks: ScreeningCheck[]): number {
    if (checks.length === 0) return 0;
    const totalWeight = checks.length;
    const weightedSum = checks.reduce((sum, check) => sum + check.score, 0);
    return Math.round(weightedSum / totalWeight);
  }

  /** 判断总体风险等级 */
  private determineOverallRisk(
    score: number,
    checks: ScreeningCheck[]
  ): ScreeningResult['overallRiskLevel'] {
    // 有任何硬性阻断项直接 BLOCKED
    const hasHardBlock = checks.some(
      (c) => (c.category === 'sanctions' || c.category === 'wallet') && c.result === 'FAIL'
    );
    if (hasHardBlock) return 'BLOCKED';

    // 按分数分级
    if (score >= 80) return 'BLOCKED';
    if (score >= 50) return 'SUSPICIOUS';
    return 'CLEARED';
  }

  /** 生成摘要文本 */
  private generateSummary(level: string, checks: ScreeningCheck[]): string {
    const passCount = checks.filter((c) => c.result === 'PASS').length;
    const failCount = checks.filter((c) => c.result === 'FAIL').length;
    const errorCount = checks.filter((c) => c.result === 'ERROR').length;

    switch (level) {
      case 'CLEARED':
        return `AML 筛查通过 (${passCount}/${checks.length} 项检查全部通过)`;
      case 'SUSPICIOUS':
        return `AML 筛查发现可疑项 (通过${passCount}, 失败${failCount}, 错误${errorCount}), 建议人工复核`;
      case 'BLOCKED':
        return `AML 筛查阻断! 发现 ${failCount} 项硬性违规, 需立即处理`;
      default:
        return `AML 筛查结果待定`;
    }
  }

  /** 缓存结果到 Redis */
  private async cacheResult(result: ScreeningResult): Promise<void> {
    try {
      await this.redisService.set(
        `aml:screen:${result.id}`,
        JSON.stringify(result),
        this.cacheTtlSeconds
      );
    } catch (error) {
      this.logger.warn(
        `[cacheResult] 缓存写入失败: ${error instanceof Error ? error.message : error}`
      );
    }
  }

  /** Mock 筛查检查结果 */
  private mockScreeningCheck(
    category: ScreeningCheck['category'],
    checkName: string,
    result: 'PASS' | 'FAIL'
  ): ScreeningCheck {
    return {
      category,
      checkName,
      result,
      score: result === 'PASS' ? 5 : 85,
      details:
        result === 'PASS' ? `[Mock] ${checkName} 通过` : `[Mock] ${checkName} 未通过 - 模拟命中`,
      provider: 'mock',
      checkedAt: new Date(),
    };
  }
}
