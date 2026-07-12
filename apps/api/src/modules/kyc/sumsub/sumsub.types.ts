/**
 * Sumsub REST API 类型定义
 * 覆盖: 申请人状态/审核结果/验证类型/Webhook/访问令牌/配置
 */

// ============================================================
// 申请人状态枚举
// ============================================================
export enum ApplicantStatus {
  /** 初始创建，等待用户提交 */
  PENDING = 'pending',
  /** 用户已开始填写 */
  INIT = 'init',
  /** 需要重新提交(临时拒绝) */
  RETRY = 'retry',
  /** 临时拒绝，需补充材料 */
  TEMP_REJECTED = 'tempRejected',
  /** 审核完成(最终结果) */
  COMPLETED = 'completed',
}

// ============================================================
// 审核结果颜色码 (Sumsub 标准)
// ============================================================
export enum ReviewResult {
  /** 通过 - 自动或人工审核通过 */
  GREEN = 'green',
  /** 拒绝 - 明确拒绝 */
  RED = 'red',
  /** 需人工复审 - 系统无法确定 */
  YELLOW = 'yellow',
}

// ============================================================
// 审核决定
// ============================================================
export enum ReviewAnswer {
  ACCEPT = 'accept',
  REJECT = 'reject',
}

// ============================================================
// 验证检查类型
// ============================================================
export enum VerificationType {
  /** 身份证件 */
  ID = 'id',
  /** 人脸自拍 */
  SELFIE = 'selfie',
  /** 地址证明 */
  PROOF_OF_ADDRESS = 'proof_of_address',
  /** 背景调查 */
  BACK_CHECK = 'back_check',
  /** 手机号验证 */
  PHONE = 'phone',
  /** 制裁名单筛查 */
  WATCHLIST = 'watchlist',
}

// ============================================================
// 申请人基本信息
// ============================================================
export interface ApplicantInfo {
  id: string;
  externalUserId: string;
  levelName: string;
  createdAt: string;
  /** 审核状态: pending/init/retry/tempRejected/completed */
  reviewStatus: ApplicantStatus;
  /** 审核结果: green/red/yellow */
  reviewResult?: ReviewResult;
  /** 审核备注 */
  reviewComment?: string;
  /** 拒绝原因标签 */
  reviewRejectType?: string;
  /** 信息一致性得分 0-100 */
  infoMatchScore?: number;
  /** 提交的证件列表 */
  documents?: DocumentInfo[];
}

// ============================================================
// 证件信息
// ============================================================
export interface DocumentInfo {
  id: string;
  /** 证件类型: ID_CARD/PASSPORT/DRIVER_LICENSE 等 */
  type: string;
  /** 证件子类型 */
  subType?: string;
  /** 国家代码 ISO 3166-1 alpha-2 */
  country?: string;
  /** 审核状态 */
  reviewStatus?: ReviewResult;
  /** 审核拒绝原因 */
  rejectReason?: string;
  /** 证件图片 URL 列表 */
  imageIds?: string[];
  /** 过期日期 (ISO 8601) */
  expiryDate?: string;
  /** 是否已过期 */
  isExpired?: boolean;
}

// ============================================================
// 风险信息
// ============================================================
export interface RiskInfo {
  /** 综合风险评分 0-100 */
  score: number;
  /** 风险等级: LOW/MEDIUM/HIGH/CRITICAL */
  level: string;
  /** 制裁名单命中 */
  sanctionsHit: boolean;
  /** PEP 命中 */
  pepHit: boolean;
  /** 负面新闻命中 */
  adverseMediaHit: boolean;
  /** 风险详情 */
  details?: RiskDetail[];
}

export interface RiskDetail {
  category: string;
  description: string;
  severity: 'low' | 'medium' | 'high' | 'critical';
}

// ============================================================
// Webhook 事件负载
// ============================================================
export interface WebhookPayload {
  /** 事件类型 */
  type: WebhookEventType;
  /** 申请人 ID (Sumsub 内部) */
  applicantId: string;
  /** 外部用户 ID (系统 userId) */
  externalUserId: string;
  /** 审核级别名称 */
  levelName: string;
  /** 审核结果 */
  reviewResult?: ReviewResult;
  /** 审核评论 */
  reviewAnswer?: ReviewAnswer;
  /** 审核备注/原因 */
  reviewComment?: string;
  /** 拒绝原因类型 */
  reviewRejectType?: string;
  /** 申请人信息快照 */
  applicantInfo?: Partial<ApplicantInfo>;
  /** 图片处理结果 */
  imageReviewResults?: ImageReviewResult[];
  /** 时间戳 */
  createdAt: string;
  /** 校验和(用于验签) */
  digest?: string;
}

/** Webhook 事件类型 */
export enum WebhookEventType {
  /** 申请人审核完成 */
  REVIEW_COMPLETED = 'applicant.review.completed',
  /** 申请人被审核(人工) */
  APPLICANT_REVIEWED = 'applicant.reviewed',
  /** 申请人被删除 */
  APPLICANT_DELETED = 'applicant.deleted',
  /** 申请人个人信息变更 */
  PERSONAL_INFO_CHANGED = 'applicant.personalInfo.changed',
  /** 证件审核完成 */
  DOCUMENT_ISSUED = 'applicant.document.issued',
  /** 重新验证触发 */
  RETRY_REQUESTED = 'applicant.retry.requested',
  /** 人工审核分配 */
  MANUAL_REVIEW_ASSIGNED = 'applicant.manualReview.assigned',
}

/** 图片审核结果 */
export interface ImageReviewResult {
  imageId: string;
  imageName: string;
  /** 审核结果 */
  reviewResult: ReviewResult;
  /** 拒绝标签列表 */
  rejectLabels?: string[];
  /** 审核备注 */
  comment?: string;
}

// ============================================================
// 访问令牌响应
// ============================================================
export interface AccessTokenResponse {
  /** 访问令牌 - 用于前端 SDK 初始化 */
  token: string;
  /** 申请人 ID (Sumsub 内部) */
  applicantId: string;
  /** 外部用户 ID */
  externalUserId: string;
  /** 审核级别名称 */
  levelName: string;
  /** 令牌有效期(秒) */
  expiresIn?: number;
}

// ============================================================
// 审核级别配置
// ============================================================
export interface LevelConfig {
  /** 级别名称 */
  name: string;
  /** 级别描述 */
  description?: string;
  /** 必需的验证类型 */
  requiredVerifications: VerificationType[];
  /** 是否启用 */
  enabled: boolean;
}

// ============================================================
// 验证结果详情
// ============================================================
export interface VerificationResult {
  /** 验证检查类型 */
  checkType: VerificationType;
  /** 检查名称 */
  checkName: string;
  /** 审核结果 */
  result: ReviewResult;
  /** 检查详情 */
  details?: Record<string, unknown>;
  /** 错误信息 */
  error?: string;
  /** 完成时间 */
  completedAt?: string;
}

// ============================================================
// API 通用响应包装
// ============================================================
export interface SumsubApiResponse<T = unknown> {
  /** Sumsub 返回数据 */
  data: T;
  /** HTTP 状态码 */
  statusCode: number;
  /** 响应头 */
  headers: Record<string, string>;
  /** 请求耗时(ms) */
  latencyMs: number;
}

// ============================================================
// 分页参数
// ============================================================
export interface PaginationParams {
  page?: number;
  pageSize?: number;
  offset?: number;
  limit?: number;
}

// ============================================================
// 申请人列表查询参数
// ============================================================
export interface ApplicantListParams extends PaginationParams {
  status?: ApplicantStatus;
  levelName?: string;
  dateFrom?: string;
  dateTo?: string;
}
