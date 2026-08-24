import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../../common/prisma.service';

// ============================================================
// 风险评分引擎类型定义
// ============================================================

/** 风险等级枚举 */
export enum RiskLevel {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

/** 风险行动建议 */
export interface RiskAction {
  level: RiskLevel;
  actions: string[];
  monitoringRequired: boolean;
  autoFreezeThreshold: boolean;
}

/** 风险规则定义 */
export interface RiskRule {
  id: string;
  name: string;
  category: 'identity' | 'transaction' | 'behavioral' | 'geographic';
  weight: number; // 权重 0-1
  condition: string; // 条件表达式描述
  evaluator: (context: RiskContext) => number; // 评分函数 0-100
  active: boolean;
}

/** 风险计算上下文 */
export interface RiskContext {
  userId: number;
  // 身份维度
  kycCompleted: boolean;
  kycLevel: string;
  documentExpiryDays: number;
  infoConsistency: number; // 信息一致性 0-100
  // 交易维度
  transactionFrequency: number; // 近30天交易次数
  transactionAvgAmount: number; // 平均交易金额
  crossBorderRatio: number; // 跨境交易比例 0-1
  amountAnomalyScore: number; // 金额异常分 0-100
  // 行为维度
  loginIpChanges: number; // IP变化次数(近7天)
  deviceFingerprintChange: boolean; // 设备指纹变化
  failedLoginAttempts: number; // 登录失败次数
  // 地理维度
  registrationCountry: string;
  ipGeolocation: string;
  bankCountry: string;
  highRiskCountryFlag: boolean;
}

/** 风险评估结果 */
export interface RiskAssessmentResult {
  userId: number;
  overallScore: number;
  riskLevel: RiskLevel;
  dimensionScores: {
    identity: number;
    transaction: number;
    behavioral: number;
    geographic: number;
  };
  recommendedActions: RiskAction;
  assessedAt: Date;
  nextReviewDate: Date;
}

/** 默认风险阈值配置 */
const DEFAULT_THRESHOLDS = {
  low: 30,
  medium: 60,
  high: 80,
};

@Injectable()
export class RiskCalculatorService {
  private readonly logger = new Logger(RiskCalculatorService.name);
  private thresholds: typeof DEFAULT_THRESHOLDS;
  private rules: RiskRule[];

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    // 从环境变量读取阈值配置
    this.thresholds = {
      low: this.configService.get<number>('RISK_LOW_THRESHOLD', DEFAULT_THRESHOLDS.low),
      medium: this.configService.get<number>('RISK_MEDIUM_THRESHOLD', DEFAULT_THRESHOLDS.medium),
      high: this.configService.get<number>('RISK_HIGH_THRESHOLD', DEFAULT_THRESHOLDS.high),
    };

    // 初始化默认规则集
    this.rules = this.initializeDefaultRules();
    this.logger.log(
      `风险计算器初始化完成, 阈值: LOW<${this.thresholds.low} MED<${this.thresholds.medium} HIGH<${this.thresholds.high}`
    );
  }

  /**
   * 计算用户综合风险评分 (核心入口)
   *
   * 四维加权模型:
   * - 身份风险(25%): KYC完成度/证件有效期/信息一致性
   * - 交易风险(25%): 交易频率/金额异常/跨境比例
   * - 行为风险(25%): 登录IP地理位置/设备指纹变化
   * - 地域风险(25%): 注册地/IP归属地/银行开户地
   *
   * 返回 0-100 的综合风险分
   */
  async calculateUserRisk(userId: number): Promise<RiskAssessmentResult> {
    const startTime = Date.now();
    this.logger.log(`[calculateUserRisk] 开始评估 userId=${userId}`);

    try {
      // 1. 收集上下文数据
      const context = await this.buildRiskContext(userId);

      // 2. 各维度独立评分
      const dimensionScores = {
        identity: this.evaluateDimension(context, 'identity'),
        transaction: this.evaluateDimension(context, 'transaction'),
        behavioral: this.evaluateDimension(context, 'behavioral'),
        geographic: this.evaluateDimension(context, 'geographic'),
      };

      // 3. 加权汇总 (各维度等权 25%)
      const overallScore = Math.round(
        dimensionScores.identity * 0.25 +
          dimensionScores.transaction * 0.25 +
          dimensionScores.behavioral * 0.25 +
          dimensionScores.geographic * 0.25
      );

      // 4. 确定风险等级
      const riskLevel = this.getRiskLevel(overallScore);

      // 5. 获取建议行动
      const recommendedActions = this.getRiskActions(riskLevel);

      // 6. 计算下次复查日期
      const nextReviewDate = this.calculateNextReviewDate(riskLevel);

      const result: RiskAssessmentResult = {
        userId,
        overallScore,
        riskLevel,
        dimensionScores,
        recommendedActions,
        assessedAt: new Date(),
        nextReviewDate,
      };

      // 7. 持久化到数据库
      await this.updateUserRiskAssessment(userId, result);

      const latency = Date.now() - startTime;
      this.logger.log(
        `[calculateUserRisk] userId=${userId} 完成, score=${overallScore}, level=${riskLevel}, 耗时=${latency}ms`
      );

      return result;
    } catch (error) {
      this.logger.error(
        `[calculateUserRisk] 评估失败: ${error instanceof Error ? error.message : error}`
      );
      throw error;
    }
  }

  /**
   * 根据分数返回风险等级
   */
  getRiskLevel(score: number): RiskLevel {
    if (score >= this.thresholds.high) return RiskLevel.CRITICAL;
    if (score >= this.thresholds.medium) return RiskLevel.HIGH;
    if (score >= this.thresholds.low) return RiskLevel.MEDIUM;
    return RiskLevel.LOW;
  }

  /**
   * 根据风险等级返回建议行动
   */
  getRiskActions(level: RiskLevel): RiskAction {
    const actionMap: Record<RiskLevel, RiskAction> = {
      [RiskLevel.LOW]: {
        level: RiskLevel.LOW,
        actions: ['常规监控', '允许全部平台功能'],
        monitoringRequired: false,
        autoFreezeThreshold: false,
      },
      [RiskLevel.MEDIUM]: {
        level: RiskLevel.MEDIUM,
        actions: ['提高监控频率', '限制大额交易', '定期复核'],
        monitoringRequired: true,
        autoFreezeThreshold: false,
      },
      [RiskLevel.HIGH]: {
        level: RiskLevel.HIGH,
        actions: ['实时监控所有交易', '限制提现功能', '触发AML深度审查', '通知合规团队'],
        monitoringRequired: true,
        autoFreezeThreshold: false,
      },
      [RiskLevel.CRITICAL]: {
        level: RiskLevel.CRITICAL,
        actions: ['立即冻结账户', '上报监管机构', '启动法律审查程序', '保留所有证据'],
        monitoringRequired: true,
        autoFreezeThreshold: true,
      },
    };
    return actionMap[level];
  }

  /**
   * 将风险评估结果写入 UserRiskAssessment 表
   */
  async updateUserRiskAssessment(userId: number, result: RiskAssessmentResult): Promise<void> {
    try {
      await this.prisma.userRiskAssessment.upsert({
        where: { userId },
        create: {
          userId,
          overallScore: result.overallScore,
          riskLevel: result.riskLevel,
          identityRisk: result.dimensionScores.identity,
          transactionRisk: result.dimensionScores.transaction,
          behavioralRisk: result.dimensionScores.behavioral,
          geographicRisk: result.dimensionScores.geographic,
          lastAssessedAt: new Date(),
          nextReviewDate: result.nextReviewDate,
        },
        update: {
          overallScore: result.overallScore,
          riskLevel: result.riskLevel,
          identityRisk: result.dimensionScores.identity,
          transactionRisk: result.dimensionScores.transaction,
          behavioralRisk: result.dimensionScores.behavioral,
          geographicRisk: result.dimensionScores.geographic,
          lastAssessedAt: new Date(),
          nextReviewDate: result.nextReviewDate,
          updatedAt: new Date(),
        },
      });
      this.logger.debug(`[updateUserRiskAssessment] 已更新 userId=${userId}`);
    } catch (error) {
      this.logger.error(
        `[updateUserRiskAssessment] 更新失败 userId=${userId}: ${error instanceof Error ? error.message : error}`
      );
      // 不抛出，避免影响主流程
    }
  }

  /**
   * 可配置规则引擎 - 动态添加/修改规则
   */
  riskRuleEngine(rules: RiskRule[]): RiskAssessmentResult {
    // 规则引擎支持动态配置，用于未来扩展
    this.logger.log(`[riskRuleEngine] 加载 ${rules.length} 条自定义规则`);
    this.rules = [...this.initializeDefaultRules(), ...rules];
    // 返回一个占位结果，实际评估通过 calculateUserRisk 进行
    return {} as RiskAssessmentResult;
  }

  // ============================================================
  // 私有方法: 维度评估
  // ============================================================

  /** 评估单个维度的风险分数 */
  private evaluateDimension(context: RiskContext, dimension: RiskRule['category']): number {
    const relevantRules = this.rules.filter((r) => r.category === dimension && r.active);
    if (relevantRules.length === 0) return 0;

    // 加权平均该维度下所有规则的得分
    const totalWeight = relevantRules.reduce((sum, r) => sum + r.weight, 0);
    const weightedScore = relevantRules.reduce((sum, rule) => {
      const ruleScore = rule.evaluator(context);
      return sum + ruleScore * rule.weight;
    }, 0);

    return Math.round(weightedScore / totalWeight);
  }

  /** 构建风险评估上下文 - 从数据库收集用户数据 */
  private async buildRiskContext(userId: number): Promise<RiskContext> {
    // 并行查询用户相关数据
    const [user, kycRecords, didIdentity, recentPayments, loginHistory] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          kycStatus: true,
          kycVerifiedAt: true,
          createdAt: true,
        },
      }),
      this.prisma.kycRecord.findFirst({
        where: { userId },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.didIdentity.findUnique({
        where: { userId },
        select: {
          id: true,
          kycStatus: true,
          amlStatus: true,
          riskLevel: true,
          primaryWallet: true,
          memberLevel: true,
        },
      }),
      // 近30天支付记录统计
      this.prisma.paymentTransaction.groupBy({
        by: ['status'],
        where: {
          userId,
          createdAt: { gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
        },
        _count: true,
        _sum: { amount: true },
      }),
      // 登录历史统计
      this.prisma.loginHistory.aggregate({
        where: {
          userId,
          createdAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
        _count: true,
      }),
    ]);

    // 组装上下文
    return {
      userId,
      // 身份维度
      kycCompleted: user?.kycStatus === 'verified',
      kycLevel: didIdentity?.memberLevel || 'standard',
      documentExpiryDays: this.calcDocExpiryDays(user?.kycVerifiedAt),
      infoConsistency: this.calcInfoConsistency(kycRecords),
      // 交易维度 (简化估算)
      transactionFrequency: recentPayments.reduce((sum, p) => sum + p._count, 0),
      transactionAvgAmount: this.calcAvgAmount(recentPayments),
      crossBorderRatio: 0.2, // 默认跨境比例 (实际应从交易数据计算)
      amountAnomalyScore: 10, // 默认无异常
      // 行为维度
      loginIpChanges: Math.min(loginHistory._count / 2, 10), // 估算IP变化
      deviceFingerprintChange: false,
      failedLoginAttempts: 0, // 应从登录历史筛选 status=failed
      // 地理维度
      registrationCountry: 'CN', // 默认中国 (实际应从注册信息获取)
      ipGeolocation: 'CN',
      bankCountry: 'CN',
      highRiskCountryFlag: false,
    };
  }

  // ============================================================
  // 默认规则集初始化
  // ============================================================

  private initializeDefaultRules(): RiskRule[] {
    return [
      // ===== 身份风险规则 =====
      {
        id: 'id_kyc_complete',
        name: 'KYC 完成度检查',
        category: 'identity',
        weight: 0.4,
        condition: 'KYC未完成则高分',
        evaluator: (ctx) => (ctx.kycCompleted ? 0 : 70),
        active: true,
      },
      {
        id: 'id_doc_expiry',
        name: '证件临期检查',
        category: 'identity',
        weight: 0.3,
        condition: '证件90天内到期则中等风险',
        evaluator: (ctx) => {
          if (ctx.documentExpiryDays < 0) return 90;
          if (ctx.documentExpiryDays < 90) return 50;
          if (ctx.documentExpiryDays < 180) return 25;
          return 0;
        },
        active: true,
      },
      {
        id: 'id_consistency',
        name: '信息一致性检查',
        category: 'identity',
        weight: 0.3,
        condition: 'KYC与DID信息不一致则风险',
        evaluator: (ctx) => 100 - ctx.infoConsistency,
        active: true,
      },

      // ===== 交易风险规则 =====
      {
        id: 'tx_frequency',
        name: '高频交易检测',
        category: 'transaction',
        weight: 0.35,
        condition: '近30天超过50笔交易则高风险',
        evaluator: (ctx) => {
          if (ctx.transactionFrequency > 100) return 90;
          if (ctx.transactionFrequency > 50) return 65;
          if (ctx.transactionFrequency > 20) return 35;
          return 5;
        },
        active: true,
      },
      {
        id: 'tx_amount_anomaly',
        name: '金额异常检测',
        category: 'transaction',
        weight: 0.35,
        condition: '平均交易金额远超历史基线',
        evaluator: (ctx) => ctx.amountAnomalyScore,
        active: true,
      },
      {
        id: 'tx_cross_border',
        name: '跨境交易比例',
        category: 'transaction',
        weight: 0.3,
        condition: '高跨境交易比例增加洗钱风险',
        evaluator: (ctx) => Math.round(ctx.crossBorderRatio * 100),
        active: true,
      },

      // ===== 行为风险规则 =====
      {
        id: 'bh_ip_change',
        name: '频繁IP变更检测',
        category: 'behavioral',
        weight: 0.4,
        condition: '近7天内IP频繁变更',
        evaluator: (ctx) => {
          if (ctx.loginIpChanges > 8) return 85;
          if (ctx.loginIpChanges > 4) return 55;
          if (ctx.loginIpChanges > 2) return 25;
          return 5;
        },
        active: true,
      },
      {
        id: 'bh_device_change',
        name: '设备指纹变更',
        category: 'behavioral',
        weight: 0.35,
        condition: '设备指纹突然变化',
        evaluator: (ctx) => (ctx.deviceFingerprintChange ? 70 : 0),
        active: true,
      },
      {
        id: 'bh_failed_login',
        name: '暴力破解检测',
        category: 'behavioral',
        weight: 0.25,
        condition: '多次登录失败',
        evaluator: (ctx) => {
          if (ctx.failedLoginAttempts > 10) return 95;
          if (ctx.failedLoginAttempts > 5) return 60;
          if (ctx.failedLoginAttempts > 2) return 25;
          return 0;
        },
        active: true,
      },

      // ===== 地域风险规则 =====
      {
        id: 'geo_high_risk_country',
        name: '高风险国家标记',
        category: 'geographic',
        weight: 0.5,
        condition: '注册地在FATF高风险名单',
        evaluator: (ctx) => (ctx.highRiskCountryFlag ? 90 : 5),
        active: true,
      },
      {
        id: 'geo_mismatch',
        name: '地理不一致检测',
        category: 'geographic',
        weight: 0.5,
        condition: '注册地/IP/银行归属地不一致',
        evaluator: (ctx) => {
          const locations = [ctx.registrationCountry, ctx.ipGeolocation, ctx.bankCountry].filter(
            Boolean
          );
          const uniqueLocations = new Set(locations).size;
          if (uniqueLocations >= 3) return 75; // 三地不同
          if (uniqueLocations === 2) return 35; // 两地不同
          return 5;
        },
        active: true,
      },
    ];
  }

  // ============================================================
  // 辅助计算方法
  // ============================================================

  /** 计算证件剩余有效天数 */
  private calcDocExpiryDays(verifiedAt: Date | null): number {
    if (!verifiedAt) return -999; // 未验证
    // 假设证件有效期5年 (1800天)
    const expiryDate = new Date(verifiedAt.getTime() + 1800 * 24 * 60 * 60 * 1000);
    const daysRemaining = Math.ceil((expiryDate.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
    return daysRemaining;
  }

  /** 计算 KYC 信息一致性 */
  private calcInfoConsistency(_kycRecord: any): number {
    // 简化版: 默认高一致性 (实际应比对 KYC 记录与 DID 信息)
    return 90;
  }

  /** 计算平均交易金额 */
  private calcAvgAmount(
    paymentGroups: { _sum: { amount: number | null }; _count: number }[]
  ): number {
    const totalAmount = paymentGroups.reduce((sum, pg) => sum + (pg._sum.amount || 0), 0);
    const totalCount = paymentGroups.reduce((sum, pg) => sum + pg._count, 0);
    return totalCount > 0 ? totalAmount / totalCount : 0;
  }

  /** 计算下次复查日期 */
  private calculateNextReviewDate(level: RiskLevel): Date {
    const now = new Date();
    const reviewIntervals: Record<RiskLevel, number> = {
      [RiskLevel.LOW]: 180, // 低风险: 6个月
      [RiskLevel.MEDIUM]: 90, // 中风险: 3个月
      [RiskLevel.HIGH]: 30, // 高风险: 1个月
      [RiskLevel.CRITICAL]: 7, // 危急: 1周
    };
    const daysToAdd = reviewIntervals[level];
    now.setDate(now.getDate() + daysToAdd);
    return now;
  }
}
