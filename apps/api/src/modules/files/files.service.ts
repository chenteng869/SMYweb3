import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';
import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { Express } from 'express';

// 动态导入 sharp（可选依赖）
let sharp: any;
try {
  sharp = require('sharp');
} catch (e) {
  // sharp 未安装，跳过缩略图功能
}

export interface FileInfo {
  id: number;
  originalName: string;
  filename: string;
  mimeType: string;
  size: number;
  url: string;
  thumbnailUrl?: string;
  createdAt: Date;
}

// 文件类型白名单
const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/webp',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'video/mp4',
  'audio/mpeg',
  'application/zip',
]);

const ALLOWED_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.gif',
  '.webp',
  '.pdf',
  '.doc',
  '.docx',
  '.xls',
  '.xlsx',
  '.ppt',
  '.pptx',
  '.txt',
  '.mp4',
  '.mp3',
  '.zip',
]);

// 图片 MIME 类型（用于生成缩略图）
const IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/gif', 'image/webp']);

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);
  private readonly uploadDir = path.join(process.cwd(), 'uploads');
  private readonly maxFileSize = 10 * 1024 * 1024; // 10MB
  private readonly maxFilesCount = 10;

  constructor(
    private readonly prisma: PrismaService,
    private readonly minioService: MinioService
  ) {
    // 确保上传目录存在
    this.ensureUploadDir();
  }

  private ensureUploadDir(): void {
    if (!fs.existsSync(this.uploadDir)) {
      fs.mkdirSync(this.uploadDir, { recursive: true });
      this.logger.log(`Upload directory created: ${this.uploadDir}`);
    }
  }

  /**
   * 获取日期子目录路径 (uploads/2026/06/20/)
   */
  private getDateSubDir(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const dateDir = path.join(this.uploadDir, String(year), month, day);

    if (!fs.existsSync(dateDir)) {
      fs.mkdirSync(dateDir, { recursive: true });
    }

    return dateDir;
  }

  /**
   * 文件名消毒 - 去除特殊字符防止路径遍历攻击
   */
  sanitizeFilename(filename: string): string {
    // 移除路径遍历字符和特殊字符
    const sanitized = filename
      .replace(/\.\./g, '') // 移除 ..
      .replace(/[\/\\:*?"<>|]/g, '_') // 替换非法字符为 _
      .replace(/^\./, '_') // 开头的点替换为 _
      .trim();

    // 如果消毒后为空，使用默认名称
    return sanitized || 'unnamed_file';
  }

  /**
   * 验证文件类型和大小
   */
  validateFile(file: Express.Multer.File): { valid: boolean; error?: string } {
    // 检查文件大小
    if (file.size > this.maxFileSize) {
      return {
        valid: false,
        error: `File size ${(file.size / 1024 / 1024).toFixed(2)}MB exceeds limit of 10MB`,
      };
    }

    // 检查 MIME 类型
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return {
        valid: false,
        error: `MIME type ${file.mimetype} is not allowed`,
      };
    }

    // 检查文件扩展名
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(ext)) {
      return {
        valid: false,
        error: `File extension ${ext} is not allowed`,
      };
    }

    return { valid: true };
  }

  /**
   * 计算文件的 SHA-256 哈希
   */
  async calculateFileHash(buffer: Buffer): Promise<string> {
    return crypto.createHash('sha256').update(buffer).digest('hex');
  }

  /**
   * 生成缩略图（仅对图片文件）
   */
  async generateThumbnail(filePath: string, originalName: string): Promise<string | null> {
    if (!sharp) {
      this.logger.warn('Sharp not installed, skipping thumbnail generation');
      return null;
    }

    try {
      const ext = path.extname(originalName).toLowerCase();
      const thumbnailName = `thumb_${path.basename(originalName, ext)}_200x200.jpg`;
      const thumbnailPath = path.join(path.dirname(filePath), thumbnailName);

      await sharp(filePath)
        .resize(200, 200, { fit: 'cover' })
        .jpeg({ quality: 80 })
        .toFile(thumbnailPath);

      return thumbnailPath;
    } catch (error) {
      this.logger.error(`Failed to generate thumbnail: ${(error as Error).message}`);
      return null;
    }
  }

  /**
   * 上传单个文件
   */
  async uploadFile(file: Express.Multer.File): Promise<FileInfo> {
    // 验证文件
    const validation = this.validateFile(file);
    if (!validation.valid) {
      throw new Error(validation.error);
    }

    // 消毒文件名
    const sanitizedOriginalName = this.sanitizeFilename(file.originalname);
    const ext = path.extname(sanitizedOriginalName).toLowerCase();

    // 生成唯一文件名
    const uniqueFilename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const dateDir = this.getDateSubDir();
    const filePath = path.join(dateDir, uniqueFilename);

    // 移动文件到目标位置（从 temp 目录）
    if (file.path !== filePath) {
      fs.renameSync(file.path, filePath);
    }

    // 读取文件内容用于计算哈希
    const fileBuffer = fs.readFileSync(filePath);
    const hashSha256 = await this.calculateFileHash(fileBuffer);

    // 生成缩略图（如果是图片）
    let thumbnailPath: string | null = null;
    if (IMAGE_MIME_TYPES.has(file.mimetype)) {
      thumbnailPath = await this.generateThumbnail(filePath, sanitizedOriginalName);
    }

    // 尝试上传到 MinIO，失败则降级为本地存储
    let storagePath: string;
    let url: string;

    try {
      // 尝试 MinIO 上传
      const minioResult = await this.minioService.upload(
        'smyweb3-files',
        `${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/${String(new Date().getDate()).padStart(2, '0')}/${uniqueFilename}`,
        fileBuffer,
        {
          contentType: file.mimetype,
          size: file.size,
        }
      );
      storagePath = minioResult.key;
      url = minioResult.url;
      this.logger.log(`File uploaded to MinIO: ${storagePath}`);

      // 如果生成了缩略图，也上传到 MinIO
      if (thumbnailPath) {
        try {
          const thumbBuffer = fs.readFileSync(thumbnailPath);
          const thumbFilename = `thumb_${uniqueFilename.replace(ext, '.jpg')}`;
          await this.minioService.upload(
            'smyweb3-files',
            `${new Date().getFullYear()}/${String(new Date().getMonth() + 1).padStart(2, '0')}/${String(new Date().getDate()).padStart(2, '0')}/thumbnails/${thumbFilename}`,
            thumbBuffer,
            {
              contentType: 'image/jpeg',
              size: thumbBuffer.length,
            }
          );
          // 删除本地缩略图
          fs.unlinkSync(thumbnailPath);
        } catch (thumbError) {
          this.logger.warn(`Failed to upload thumbnail to MinIO: ${(thumbError as Error).message}`);
        }
      }

      // 删除本地文件（已上传到 MinIO）
      fs.unlinkSync(filePath);
    } catch (minioError) {
      // MinIO 不可用，降级为本地存储
      this.logger.warn(`MinIO unavailable, using local storage: ${(minioError as Error).message}`);
      storagePath = filePath;
      url = `/api/files/download/${uniqueFilename}`;

      // 缩略图也保留在本地
      if (thumbnailPath) {
        // 缩略图路径保持不变
      }
    }

    // 保存记录到数据库
    const fileRecord = await this.prisma.fileStorage.create({
      data: {
        fileName: uniqueFilename,
        originalName: sanitizedOriginalName,
        mimeType: file.mimetype,
        sizeBytes: BigInt(file.size),
        storagePath: storagePath,
        hashSha256: hashSha256,
        bucket: 'smyweb3-files',
      },
    });

    this.logger.log(`File uploaded successfully: ${fileRecord.id} - ${sanitizedOriginalName}`);

    return {
      id: fileRecord.id,
      originalName: fileRecord.originalName,
      filename: fileRecord.fileName,
      mimeType: fileRecord.mimeType,
      size: Number(fileRecord.sizeBytes),
      url: url,
      createdAt: fileRecord.createdAt,
    };
  }

  /**
   * 批量上传文件
   */
  async uploadMultipleFiles(files: Express.Multer.File[]): Promise<FileInfo[]> {
    if (files.length > this.maxFilesCount) {
      throw new Error(`Maximum ${this.maxFilesCount} files allowed per request`);
    }

    const results: FileInfo[] = [];
    for (const file of files) {
      try {
        const result = await this.uploadFile(file);
        results.push(result);
      } catch (error) {
        this.logger.error(
          `Failed to upload file ${file.originalname}: ${(error as Error).message}`
        );
        // 继续处理其他文件
      }
    }

    return results;
  }

  /**
   * 获取文件信息
   */
  async getFileById(id: number): Promise<FileInfo | null> {
    const file = await this.prisma.fileStorage.findUnique({
      where: { id },
    });

    if (!file) {
      return null;
    }

    return {
      id: file.id,
      originalName: file.originalName,
      filename: file.fileName,
      mimeType: file.mimeType,
      size: Number(file.sizeBytes),
      url: this.buildFileUrl(file),
      createdAt: file.createdAt,
    };
  }

  /**
   * 构建文件访问 URL
   */
  private buildFileUrl(file: any): string {
    // 如果是 MinIO 路径，返回 MinIO URL
    if (file.storagePath && !file.storagePath.startsWith(this.uploadDir)) {
      return this.minioService.getObjectUrl(file.bucket, file.storagePath);
    }

    // 本地文件返回相对路径
    return `/api/files/download/${file.fileName}`;
  }

  /**
   * 获取文件物理路径（用于下载）
   */
  async getFilePath(
    id: number
  ): Promise<{ filePath: string; mimeType: string; originalName: string } | null> {
    const file = await this.prisma.fileStorage.findUnique({
      where: { id },
    });

    if (!file) {
      return null;
    }

    // 检查是否是本地文件
    if (file.storagePath.startsWith(this.uploadDir) && fs.existsSync(file.storagePath)) {
      return {
        filePath: file.storagePath,
        mimeType: file.mimeType,
        originalName: file.originalName,
      };
    }

    // MinIO 文件 - 返回预签名 URL 或代理下载
    try {
      const presignedUrl = await this.minioService.getPresignedGetUrl(
        file.bucket,
        file.storagePath
      );
      // 对于 MinIO 文件，我们返回一个标记让 controller 处理重定向
      return {
        filePath: presignedUrl.downloadUrl || presignedUrl.uploadUrl,
        mimeType: file.mimeType,
        originalName: file.originalName,
      };
    } catch (error) {
      this.logger.error(
        `Failed to generate presigned URL for file ${id}: ${(error as Error).message}`
      );
      return null;
    }
  }

  /**
   * 删除文件（数据库记录 + 物理文件）
   */
  async deleteFile(id: number): Promise<boolean> {
    const file = await this.prisma.fileStorage.findUnique({
      where: { id },
    });

    if (!file) {
      throw new Error('File not found');
    }

    // 删除物理文件
    try {
      if (file.storagePath.startsWith(this.uploadDir)) {
        // 本地文件
        if (fs.existsSync(file.storagePath)) {
          fs.unlinkSync(file.storagePath);
          this.logger.log(`Local file deleted: ${file.storagePath}`);
        }

        // 尝试删除缩略图
        const ext = path.extname(file.fileName);
        const thumbnailPath = path.join(
          path.dirname(file.storagePath),
          `thumb_${path.basename(file.fileName, ext)}_200x200.jpg`
        );
        if (fs.existsSync(thumbnailPath)) {
          fs.unlinkSync(thumbnailPath);
        }
      } else {
        // MinIO 文件
        await this.minioService.remove(file.bucket, file.storagePath);
        this.logger.log(`MinIO file deleted: ${file.storagePath}`);
      }
    } catch (error) {
      this.logger.error(`Failed to delete physical file: ${(error as Error).message}`);
      // 继续删除数据库记录
    }

    // 删除数据库记录
    await this.prisma.fileStorage.delete({
      where: { id },
    });

    this.logger.log(`File record deleted: ${id}`);
    return true;
  }

  /**
   * 获取文件列表（分页）
   */
  async getFileList(
    page: number = 1,
    pageSize: number = 20
  ): Promise<{
    files: FileInfo[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const skip = (page - 1) * pageSize;

    const [files, total] = await Promise.all([
      this.prisma.fileStorage.findMany({
        skip,
        take: pageSize,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.fileStorage.count(),
    ]);

    return {
      files: files.map((file) => ({
        id: file.id,
        originalName: file.originalName,
        filename: file.fileName,
        mimeType: file.mimeType,
        size: Number(file.sizeBytes),
        url: this.buildFileUrl(file),
        createdAt: file.createdAt,
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  /**
   * 通过文件名获取本地文件路径（用于直接访问）
   */
  getLocalFilePath(filename: string): string | null {
    // 安全检查：防止路径遍历
    const sanitized = this.sanitizeFilename(filename);
    if (sanitized !== filename || filename.includes('..') || filename.includes('/')) {
      return null;
    }

    // 在 uploads 目录中搜索文件
    const possiblePath = path.join(this.uploadDir, filename);
    if (fs.existsSync(possiblePath)) {
      return possiblePath;
    }

    // 递归搜索（限制深度避免性能问题）
    return this.findFileRecursive(this.uploadDir, filename, 0);
  }

  private findFileRecursive(dir: string, filename: string, depth: number): string | null {
    if (depth > 3) return null; // 限制搜索深度

    try {
      const items = fs.readdirSync(dir);
      for (const item of items) {
        const itemPath = path.join(dir, item);
        const stat = fs.statSync(itemPath);

        if (stat.isDirectory()) {
          const result = this.findFileRecursive(itemPath, filename, depth + 1);
          if (result) return result;
        } else if (item === filename) {
          return itemPath;
        }
      }
    } catch (error) {
      // 忽略权限错误等
    }

    return null;
  }
}
