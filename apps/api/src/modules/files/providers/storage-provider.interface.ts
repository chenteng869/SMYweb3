/**
 * Storage Provider 统一接口定义
 * 所有文件存储服务提供者（MinIO/Local/S3/OSS）必须实现此接口
 * 策略模式 (Strategy Pattern) 核心
 */

// ============================================================
// 类型定义
// ============================================================

/** 文件上传结果 */
export interface UploadResult {
  /** 文件访问 URL */
  url: string;
  /** 存储键（唯一标识） */
  key: string;
  /** 存储桶名称 */
  bucket: string;
  /** 文件大小（字节） */
  size: number;
  /** MIME 类型 */
  mimeType: string;
}

// ============================================================
// 核心接口
// ============================================================

/**
 * Storage 提供者统一接口
 * 所有存储渠道适配器必须实现此接口
 * 遵循策略模式，通过 StorageProviderFactory 动态选择具体实现
 */
export interface StorageProvider {
  /** 提供者标识 */
  readonly name: string;

  /**
   * 上传文件
   * @param buffer 文件内容
   * @param filename 原始文件名
   * @param mimeType MIME 类型
   * @param prefix 可选的路径前缀（如 "2026/06/"）
   * @returns 上传结果
   */
  upload(
    buffer: Buffer,
    filename: string,
    mimeType: string,
    prefix?: string
  ): Promise<UploadResult>;

  /**
   * 删除文件
   * @param key 存储键
   */
  delete(key: string): Promise<void>;

  /**
   * 获取文件访问 URL
   * @param key 存储键
   * @param expiresIn 过期时间（秒）
   * @returns 访问 URL
   */
  getUrl(key: string, expiresIn?: number): Promise<string>;

  /**
   * 健康检查
   * @returns 是否可用
   */
  healthCheck(): Promise<boolean>;
}
