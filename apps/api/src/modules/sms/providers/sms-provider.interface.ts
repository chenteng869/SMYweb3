/**
 * SMS Provider 统一接口定义
 * 所有短信服务提供者（Aliyun/Twilio/Mock）必须实现此接口
 * 策略模式 (Strategy Pattern) 核心
 */

// ============================================================
// 类型定义
// ============================================================

/** 短信发送结果 */
export interface SmsSendResult {
  /** 是否发送成功 */
  success: boolean;
  /** 短信服务商消息 ID */
  messageId?: string;
  /** 提供者名称 */
  provider?: string;
  /** 费用估算（元） */
  cost?: number;
}

/** 验证码验证结果 */
export interface SmsVerifyResult {
  /** 验证码是否有效 */
  valid: boolean;
  /** 剩余尝试次数 */
  attempts?: number;
}

// ============================================================
// 核心接口
// ============================================================

/**
 * SMS 提供者统一接口
 * 所有短信渠道适配器必须实现此接口
 * 遵循策略模式，通过 SmsProviderFactory 动态选择具体实现
 */
export interface SmsProvider {
  /** 提供者标识 */
  readonly name: string;

  /**
   * 发送验证码
   * @param phone 手机号
   * @param code 验证码（6位数字）
   * @returns 发送结果
   */
  sendCode(phone: string, code: string): Promise<SmsSendResult>;

  /**
   * 发送模板短信
   * @param phone 手机号
   * @param templateCode 模板编码
   * @param params 模板参数
   * @returns 发送结果
   */
  sendMessage(
    phone: string,
    templateCode: string,
    params: Record<string, string>
  ): Promise<SmsSendResult>;

  /**
   * 验证验证码
   * @param phone 手机号
   * @param code 用户输入的验证码
   * @returns 验证结果
   */
  verifyCode(phone: string, code: string): Promise<SmsVerifyResult>;

  /**
   * 健康检查
   * @returns 是否可用
   */
  healthCheck(): Promise<boolean>;
}
