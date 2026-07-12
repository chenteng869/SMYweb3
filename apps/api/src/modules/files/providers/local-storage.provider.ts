import { Injectable, Logger } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { StorageProvider, UploadResult } from './storage-provider.interface';

/**
 * Local Storage 提供者（当前默认）
 *
 * 存储文件到本地磁盘 process.cwd()/uploads/ 目录：
 * - UUID 重命名防冲突
 * - 按日期分目录（uploads/YYYY/MM/DD/）
 * - 支持自定义前缀
 */
@Injectable()
export class LocalStorageProvider implements StorageProvider {
  readonly name = 'local';
  private readonly logger = new Logger(LocalStorageProvider.name);

  /** 根上传目录 */
  private readonly uploadDir: string;
  /** 默认桶名（逻辑概念，本地存储无实际桶） */
  private readonly bucket = 'local-uploads';

  constructor() {
    this.uploadDir = path.join(process.cwd(), 'uploads');
    this.ensureUploadDir();
    this.logger.log(`[LocalStorageProvider] 初始化完成 | dir=${this.uploadDir}`);
  }

  /**
   * 上传文件到本地目录
   */
  async upload(
    buffer: Buffer,
    filename: string,
    mimeType: string,
    prefix?: string
  ): Promise<UploadResult> {
    const ext = path.extname(filename).toLowerCase() || '.bin';
    const uniqueId = crypto.randomUUID();
    const uniqueFilename = `${uniqueId}${ext}`;

    // 构建目标路径（支持自定义前缀或按日期分目录）
    let targetSubDir: string;
    if (prefix) {
      targetSubDir = prefix.replace(/\/$/, ''); // 移除尾部斜杠
    } else {
      const now = new Date();
      targetSubDir = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;
    }

    const targetDir = path.join(this.uploadDir, targetSubDir);
    const filePath = path.join(targetDir, uniqueFilename);

    // 确保子目录存在
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }

    // 写入文件
    fs.writeFileSync(filePath, buffer);

    const storageKey = `${targetSubDir}/${uniqueFilename}`;

    this.logger.log(
      `[LocalStorage] upload() | original=${filename} | key=${storageKey} | size=${buffer.length} | mime=${mimeType}`
    );

    return {
      url: `/api/files/download/${storageKey.replace(/\//g, ':')}`,
      key: storageKey,
      bucket: this.bucket,
      size: buffer.length,
      mimeType,
    };
  }

  /**
   * 删除本地文件
   */
  async delete(key: string): Promise<void> {
    const filePath = path.join(this.uploadDir, key);

    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      this.logger.log(`[LocalStorage] delete() | key=${key}`);
    } else {
      this.logger.warn(`[LocalStorage] delete() 文件不存在 | key=${key}`);
    }
  }

  /**
   * 获取文件访问 URL（本地路径转相对 URL）
   */
  async getUrl(key: string, _expiresIn?: number): Promise<string> {
    // 本地存储不生成过期 URL，直接返回相对路径
    return `/api/files/download/${key.replace(/\//g, ':')}`;
  }

  /**
   * 健康检查（检查上传目录可写）
   */
  async healthCheck(): Promise<boolean> {
    try {
      fs.accessSync(this.uploadDir, fs.constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  // ==================== 私有方法 ====================

  /**
   * 确保上传根目录存在
   */
  private ensureUploadDir(): void {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
      this.logger.log(`[LocalStorage] 创建上传目录: ${this.uploadDir}`);
    }
  }
}
