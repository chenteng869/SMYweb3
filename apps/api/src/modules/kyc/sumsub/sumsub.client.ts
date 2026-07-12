import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse, Method } from 'axios';

// 导入类型定义
import {
  ApplicantStatus,
  ApplicantInfo,
  AccessTokenResponse,
  ReviewResult,
  RiskInfo,
  VerificationResult,
  DocumentInfo,
  SumsubApiResponse,
  ApplicantListParams,
} from './sumsub.types';

// ============================================================
// 自定义异常类
// ============================================================
export class SumsubApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly errorCode: string,
    public readonly message: string,
    public readonly responseBody?: string
  ) {
    super(`[SumSub API] ${statusCode} ${errorCode}: ${message}`);
    this.name = 'SumsubApiError';
  }
}

// ============================================================
// 重试配置
// ============================================================
interface RetryConfig {
  maxRetries: number;
  baseDelayMs: number;
  maxDelayMs: number;
  retryableStatusCodes: number[];
}

const DEFAULT_RETRY_CONFIG: RetryConfig = {
  maxRetries: 3,
  baseDelayMs: 1000,
  maxDelayMs: 10000,
  retryableStatusCodes: [429, 500, 502, 503, 504],
};

@Injectable()
export class SumsubClient {
  private readonly logger = new Logger(SumsubClient.name);
  private readonly httpClient: AxiosInstance;
  private readonly appToken: string;
  private readonly secretKey: string;
  private readonly baseUrl: string;
  private readonly mockMode: boolean;
  private readonly retryConfig: RetryConfig;

  constructor(private configService: ConfigService) {
    // 从环境变量读取配置
    this.appToken = this.configService.get<string>('SUMSUB_APP_TOKEN', '');
    this.secretKey = this.configService.get<string>('SUMSUB_SECRET_KEY', '');
    this.baseUrl = this.configService.get<string>('SUMSUB_BASE_URL', 'https://api.sumsub.com');
    // Mock 模式开关: 当未配置 appToken 时自动启用
    this.mockMode = !this.appToken || !this.secretKey;

    if (this.mockMode) {
      this.logger.warn(
        '[SumsubClient] 未检测到 SUMSUB_APP_TOKEN/SUMSUB_SECRET_KEY, 启用 Mock 模式'
      );
    }

    this.retryConfig = { ...DEFAULT_RETRY_CONFIG };

    // 创建 Axios 实例
    this.httpClient = axios.create({
      baseURL: this.baseUrl,
      timeout: 30000,
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
    });

    // 请求拦截器 - 注入签名头
    this.httpClient.interceptors.request.use((config) => {
      if (!this.mockMode) {
        config.headers = this.buildSignedHeaders(
          config.method || 'GET',
          config.url || '',
          config.data || ''
        ) as any;
      }
      return config;
    });

    // 响应拦截器 - 统一日志 + 错误转换
    this.httpClient.interceptors.response.use(
      (response) => response,
      (error) => {
        const statusCode = error.response?.status || 0;
        const errorCode = error.response?.data?.code || 'UNKNOWN';
        const errorMsg = error.response?.data?.description || error.message || '未知错误';
        throw new SumsubApiError(
          statusCode,
          errorCode,
          errorMsg,
          JSON.stringify(error.response?.data)
        );
      }
    );
  }

  // ============================================================
  // 公开方法: KYC 核心操作
  // ============================================================

  /**
   * 创建访问令牌 - 用于前端 SDK 初始化
   * @param externalUserId 外部用户ID (系统userId)
   * @param levelName 审核级别名称
   * @param ttlSeconds 令牌有效期(秒), 默认 600 (10分钟)
   */
  async createAccessToken(
    externalUserId: string,
    levelName?: string,
    ttlSeconds?: number
  ): Promise<AccessTokenResponse> {
    if (this.mockMode) return this.mockCreateAccessToken(externalUserId, levelName);

    const effectiveLevel =
      levelName || this.configService.get<string>('SUMSUB_LEVEL_NAME', 'basic-kyc-level');
    const url = `/resources/accessTokens?userId=${externalUserId}&levelName=${effectiveLevel}&ttlInSecs=${ttlSeconds || 600}`;

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry('POST', url);
      const latency = Date.now() - startTime;
      this.logger.log(
        `[createAccessToken] externalUserId=${externalUserId}, level=${effectiveLevel}, 耗时=${latency}ms`
      );
      return response.data as AccessTokenResponse;
    } catch (error) {
      this.logger.error(
        `[createAccessToken] 失败: ${error instanceof Error ? error.message : error}`
      );
      throw error;
    }
  }

  /**
   * 查询申请人状态
   * @param applicantId Sumsub 申请人内部 ID
   */
  async getApplicantStatus(applicantId: string): Promise<ApplicantStatus> {
    if (this.mockMode) return ApplicantStatus.PENDING;

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry(
        'GET',
        `/resources/applicants/${applicantId}/status`
      );
      const latency = Date.now() - startTime;
      const data = response.data as { reviewStatus: ApplicantStatus };
      this.logger.log(
        `[getApplicantStatus] applicantId=${applicantId}, status=${data.reviewStatus}, 耗时=${latency}ms`
      );
      return data.reviewStatus;
    } catch (error) {
      this.logger.error(
        `[getApplicantStatus] 失败: ${error instanceof Error ? error.message : error}`
      );
      throw error;
    }
  }

  /**
   * 获取申请人完整信息
   * @param applicantId Sumsub 申请人内部 ID
   */
  async getApplicantData(applicantId: string): Promise<ApplicantInfo> {
    if (this.mockMode) return this.mockGetApplicantData(applicantId);

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry(
        'GET',
        `/resources/applicants/${applicantId}/one`
      );
      const latency = Date.now() - startTime;
      const raw = response.data as Record<string, unknown>;
      const info = this.transformApplicantData(raw);
      this.logger.log(
        `[getApplicantData] applicantId=${applicantId}, status=${info.reviewStatus}, 耗时=${latency}ms`
      );
      return info;
    } catch (error) {
      this.logger.error(
        `[getApplicantData] 失败: ${error instanceof Error ? error.message : error}`
      );
      throw error;
    }
  }

  /**
   * 获取申请人风险评分
   * @param applicantId Sumsub 申请人内部 ID
   */
  async getRiskScore(applicantId: string): Promise<RiskInfo> {
    if (this.mockMode) return this.mockRiskScore();

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry(
        'GET',
        `/resources/applicants/${applicantId}/riskScore`
      );
      const latency = Date.now() - startTime;
      this.logger.log(`[getRiskScore] applicantId=${applicantId}, 耗时=${latency}ms`);
      return response.data as RiskInfo;
    } catch (error) {
      this.logger.error(`[getRiskScore] 失败: ${error instanceof Error ? error.message : error}`);
      // 风险评分获取失败不阻断流程，返回默认值
      return {
        score: 0,
        level: 'LOW',
        sanctionsHit: false,
        pepHit: false,
        adverseMediaHit: false,
      };
    }
  }

  /**
   * 触发重新验证 - 要求用户重新提交
   * @param applicantId Sumsub 申请人内部 ID
   * @param reason 重试原因说明
   */
  async triggerVerification(applicantId: string, reason?: string): Promise<void> {
    if (this.mockMode) {
      this.logger.log(`[Mock] triggerVerification: applicantId=${applicantId}, reason=${reason}`);
      return;
    }

    const startTime = Date.now();
    try {
      await this.requestWithRetry('POST', `/resources/applicants/${applicantId}/status/retry`, {
        reason: reason || '系统要求重新验证',
      });
      this.logger.log(
        `[triggerVerification] applicantId=${applicantId}, 耗时=${Date.now() - startTime}ms`
      );
    } catch (error) {
      this.logger.error(
        `[triggerVerification] 失败: ${error instanceof Error ? error.message : error}`
      );
      throw error;
    }
  }

  /**
   * 请求人工审核
   * @param applicantId Sumsub 申请人内部 ID
   * @param comment 审核备注
   */
  async requestCheck(applicantId: string, comment?: string): Promise<void> {
    if (this.mockMode) {
      this.logger.log(`[Mock] requestCheck: applicantId=${applicantId}`);
      return;
    }

    const startTime = Date.now();
    try {
      await this.requestWithRetry('POST', `/resources/applicants/${applicantId}/status/check`, {
        comment: comment || '请求人工审核',
      });
      this.logger.log(
        `[requestCheck] applicantId=${applicantId}, 耗时=${Date.now() - startTime}ms`
      );
    } catch (error) {
      this.logger.error(`[requestCheck] 失败: ${error instanceof Error ? error.message : error}`);
      throw error;
    }
  }

  /**
   * 上传辅助证件
   * @param applicantId Sumsub 申请人内部 ID
   * @param documentData 证件数据
   */
  async addDocument(
    applicantId: string,
    documentData: {
      metadata: { idDocType: string; idDocSubtype?: string; country?: string };
      content: string; // Base64 编码文件内容
    }
  ): Promise<{ imageId: string }> {
    if (this.mockMode) {
      this.logger.log(
        `[Mock] addDocument: applicantId=${applicantId}, type=${documentData.metadata.idDocType}`
      );
      return { imageId: `mock_img_${Date.now()}` };
    }

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry(
        'POST',
        `/resources/applicants/${applicantId}/info/idDoc`,
        documentData
      );
      this.logger.log(`[addDocument] applicantId=${applicantId}, 耗时=${Date.now() - startTime}ms`);
      return response.data as { imageId: string };
    } catch (error) {
      this.logger.error(`[addDocument] 失败: ${error instanceof Error ? error.message : error}`);
      throw error;
    }
  }

  /**
   * 获取所有验证检查结果
   * @param applicantId Sumsub 申请人内部 ID
   */
  async getVerificationResults(applicantId: string): Promise<VerificationResult[]> {
    if (this.mockMode) return this.mockVerificationResults();

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry(
        'GET',
        `/resources/applicants/${applicantId}/status/checks`
      );
      const latency = Date.now() - startTime;
      const checks = (response.data as { list: VerificationResult[] })?.list || [];
      this.logger.log(
        `[getVerificationResults] applicantId=${applicantId}, checks=${checks.length}, 耗时=${latency}ms`
      );
      return checks;
    } catch (error) {
      this.logger.error(
        `[getVerificationResults] 失败: ${error instanceof Error ? error.message : error}`
      );
      return [];
    }
  }

  /**
   * 获取申请人列表 (管理员用)
   * @param params 查询参数
   */
  async getApplicants(params?: ApplicantListParams): Promise<{
    list: ApplicantInfo[];
    total: number;
  }> {
    if (this.mockMode) return { list: [], total: 0 };

    const queryParams = new URLSearchParams();
    if (params?.status) queryParams.set('reviewStatus', params.status);
    if (params?.levelName) queryParams.set('levelName', params.levelName);
    if (params?.limit) queryParams.set('limit', String(params.limit));
    if (params?.offset) queryParams.set('offset', String(params.offset));

    const queryString = queryParams.toString();
    const url = `/resources/applicants${queryString ? `?${queryString}` : ''}`;

    const startTime = Date.now();
    try {
      const response = await this.requestWithRetry('GET', url);
      const data = response.data as { list: Record<string, unknown>[]; sizeHint: number };
      const list = (data.list || []).map((item) => this.transformApplicantData(item));
      this.logger.log(
        `[getApplicants] count=${list.length}, total=${data.sizeHint}, 耗时=${Date.now() - startTime}ms`
      );
      return { list, total: data.sizeHint || 0 };
    } catch (error) {
      this.logger.error(`[getApplicants] 失败: ${error instanceof Error ? error.message : error}`);
      return { list: [], total: 0 };
    }
  }

  // ============================================================
  // Webhook 签名验证
  // ============================================================

  /**
   * 验证 Sumsub Webhook 签名 (HMAC-SHA256)
   * @param payload 原始请求体(JSON 字符串)
   * @param signature X-Payload-Digest 头部值
   * @returns 验签是否通过
   */
  webhookSignatureVerify(payload: string, signature: string): boolean {
    if (!payload || !signature) {
      this.logger.warn('[webhookSignatureVerify] 缺少 payload 或 signature');
      return false;
    }

    try {
      const expectedDigest = crypto
        .createHmac('sha256', this.secretKey)
        .update(payload)
        .digest('base64');

      const isValid = expectedDigest === signature;
      if (!isValid) {
        this.logger.warn(
          `[webhookSignatureVerify] 签名不匹配! expected=${expectedDigest.substring(0, 16)}..., got=${signature.substring(0, 16)}...`
        );
      }
      return isValid;
    } catch (error) {
      this.logger.error(
        `[webhookSignatureVerify] 验签异常: ${error instanceof Error ? error.message : error}`
      );
      return false;
    }
  }

  // ============================================================
  // 底层 HTTP 方法 (带重试)
  // ============================================================

  private async requestWithRetry<T = unknown>(
    method: Method,
    url: string,
    data?: unknown,
    customConfig?: AxiosRequestConfig
  ): Promise<AxiosResponse<T>> {
    let lastError: Error | null = null;

    for (let attempt = 0; attempt <= this.retryConfig.maxRetries; attempt++) {
      try {
        const response = await this.httpClient.request<T>({
          method,
          url,
          data,
          ...customConfig,
        });
        return response;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        const isAxiosError = 'response' in (error as object);
        const status = isAxiosError
          ? (error as { response?: { status: number } }).response?.status
          : 0;

        // 判断是否可重试
        const shouldRetry =
          attempt < this.retryConfig.maxRetries &&
          this.retryConfig.retryableStatusCodes.includes(status || 0);

        if (!shouldRetry) throw lastError;

        // 指数退避延迟
        const delay = Math.min(
          this.retryConfig.baseDelayMs * Math.pow(2, attempt),
          this.retryConfig.maxDelayMs
        );
        this.logger.warn(
          `[请求重试] ${method} ${url} 第${attempt + 1}次失败, ${delay}ms后重试... 错误: ${lastError.message}`
        );
        await this.sleep(delay);
      }
    }

    throw lastError;
  }

  // ============================================================
  // 签名头构建 (HMAC-SHA256)
  // ============================================================

  private buildSignedHeaders(
    method: string,
    url: string,
    body: string | undefined
  ): Record<string, string> {
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const urlPath = url.includes('?') ? url.split('?')[0] : url;

    // 构建签名字符串: timestamp\nmethod\npath\nbody
    const signString = [timestamp, method.toUpperCase(), urlPath, body || ''].join('\n');
    const signature = crypto.createHmac('sha256', this.secretKey).update(signString).digest('hex');

    return {
      'X-App-Token': this.appToken,
      'X-App-Access-Ts': timestamp,
      'X-App-Access-Sig': signature,
    };
  }

  // ============================================================
  // 数据转换工具方法
  // ============================================================

  /**
   * 将 Sumsub 原始响应转换为标准化 ApplicantInfo
   */
  private transformApplicantData(raw: Record<string, unknown>): ApplicantInfo {
    const review = raw.reviewResult as Record<string, unknown> | undefined;
    const reviewStatus = (raw.reviewStatus as ApplicantStatus) || ApplicantStatus.PENDING;
    const reviewResult = (review?.reviewAnswer as ReviewResult) || undefined;

    // 解析证件列表
    const rawDocs = (raw.info as any)?.documents as Record<string, unknown>[] | undefined;
    const documents: DocumentInfo[] = (rawDocs || []).map((doc) => ({
      id: doc.id as string,
      type: (doc.idDocType as string) || '',
      subType: doc.idDocSubtype as string | undefined,
      country: doc.country as string | undefined,
      reviewStatus: ((doc as any).reviewResult?.reviewAnswer as ReviewResult) || undefined,
      rejectReason: (doc as any).reviewResult?.rejectLabels?.[0] as string | undefined,
      isExpired: doc.isExpired as boolean | undefined,
    }));

    return {
      id: raw.id as string,
      externalUserId: raw.externalUserId as string,
      levelName: raw.levelName as string,
      createdAt: (raw.createdAt as string) || new Date().toISOString(),
      reviewStatus,
      reviewResult,
      reviewComment: review?.reviewComment as string | undefined,
      reviewRejectType: review?.rejectLabels?.[0] as string | undefined,
      infoMatchScore: raw.infoMatchScore as number | undefined,
      documents,
    };
  }

  // ============================================================
  // Mock 数据生成
  // ============================================================

  private mockCreateAccessToken(externalUserId: string, levelName?: string): AccessTokenResponse {
    this.logger.log(
      `[Mock] createAccessToken: externalUserId=${externalUserId}, level=${levelName}`
    );
    return {
      token: `mock_access_token_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`,
      applicantId: `mock_applicant_${externalUserId}`,
      externalUserId,
      levelName: levelName || 'basic-kyc-level',
      expiresIn: 600,
    };
  }

  private mockGetApplicantData(_applicantId: string): ApplicantInfo {
    return {
      id: `mock_applicant_${Date.now()}`,
      externalUserId: 'mock_user',
      levelName: 'basic-kyc-level',
      createdAt: new Date().toISOString(),
      reviewStatus: ApplicantStatus.PENDING,
      documents: [
        {
          id: 'mock_doc_1',
          type: 'PASSPORT',
          country: 'CN',
          reviewStatus: undefined,
        },
      ],
    };
  }

  private mockRiskScore(): RiskInfo {
    return {
      score: 15,
      level: 'LOW',
      sanctionsHit: false,
      pepHit: false,
      adverseMediaHit: false,
      details: [
        { category: 'identity', description: '身份信息一致', severity: 'low' },
        { category: 'sanctions', description: '未命中制裁名单', severity: 'low' },
      ],
    };
  }

  private mockVerificationResults(): VerificationResult[] {
    return [
      {
        checkType: 'id' as any,
        checkName: '身份证件验证',
        result: ReviewResult.GREEN,
        completedAt: new Date().toISOString(),
      },
      {
        checkType: 'selfie' as any,
        checkName: '人脸识别验证',
        result: ReviewResult.GREEN,
        completedAt: new Date().toISOString(),
      },
      {
        checkType: 'watchlist' as any,
        checkName: '制裁名单筛查',
        result: ReviewResult.GREEN,
        completedAt: new Date().toISOString(),
      },
    ];
  }

  // ============================================================
  // 工具方法
  // ============================================================

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /** 获取当前是否为 Mock 模式 */
  isMockMode(): boolean {
    return this.mockMode;
  }
}
