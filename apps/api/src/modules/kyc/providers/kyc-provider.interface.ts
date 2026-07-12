/**
 * KYC Provider 统一接口定义
 * 所有 KYC 服务提供者（Sumsub/Onfido/Manual/Mock）必须实现此接口
 * 策略模式 (Strategy Pattern) 核心
 */

// ============================================================
// 类型定义
// ============================================================

/** KYC 申请人输入信息 */
export interface KycApplicantInput {
  /** 用户 ID */
  userId: string;
  /** 姓名 */
  name: string;
  /** 国家/地区代码 */
  country: string;
  /** 证件类型（PASSPORT/ID_CARD/DRIVING_LICENSE） */
  idType: string;
  /** 证件号码 */
  idNumber: string;
  /** 出生日期 */
  dob: string;
}

/** KYC 申请人创建结果 */
export interface KycApplicantResult {
  /** 申请人 ID（外部系统） */
  applicantId: string;
  /** 当前状态 */
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  /** 重定向 URL（用于前端跳转到第三方 KYC 页面） */
  redirectUrl?: string;
}

/** KYC Webhook 回调解析结果 */
export interface KycWebhookResult {
  /** 申请人 ID */
  applicantId: string;
  /** 审核状态 */
  status: 'APPROVED' | 'REJECTED';
  /** 拒绝原因 */
  reason?: string;
  /** 风险评分（0-100） */
  score?: number;
}

// ============================================================
// 核心接口
// ============================================================

/**
 * KYC 提供者统一接口
 * 所有 KYC 渠道适配器必须实现此接口
 * 遵循策略模式，通过 KycProviderFactory 动态选择具体实现
 */
export interface KycProvider {
  /** 提供者标识 */
  readonly name: string;

  /**
   * 创建 KYC 申请人
   * @param input 申请人信息
   * @returns 创建结果（含 applicantId 和初始状态）
   */
  createApplicant(input: KycApplicantInput): Promise<KycApplicantResult>;

  /**
   * 解析 Webhook 回调数据
   * @param body Webhook 原始请求体
   * @returns 结构化的审核结果
   */
  parseWebhook(body: unknown): KycWebhookResult;

  /**
   * 查询申请人当前状态
   * @param applicantId 申请人 ID
   * @returns 最新状态
   */
  getApplicantStatus(applicantId: string): Promise<KycApplicantResult>;

  /**
   * 健康检查
   * @returns 是否可用
   */
  healthCheck(): Promise<boolean>;
}
