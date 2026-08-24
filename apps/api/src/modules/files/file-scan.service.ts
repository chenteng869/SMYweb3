import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * 文件病毒扫描服务
 *
 * 使用 ClamAV 进行文件安全扫描。
 * 开发环境可跳过扫描（配置 SCAN_MODE=skip），生产环境强制扫描。
 *
 * 依赖：
 * - clamav-daemon (clamd) 需要在同一网络可达
 * - 或使用 ClamAV REST API 包装
 */
@Injectable()
export class FileScanService {
  private readonly logger = new Logger(FileScanService.name);
  private readonly enabled: boolean;
  private readonly clamavHost: string;
  private readonly clamavPort: number;

  constructor(private configService: ConfigService) {
    this.enabled = this.configService.get<string>('FILE_SCAN_MODE', 'skip') !== 'skip';
    this.clamavHost = this.configService.get<string>('CLAMAV_HOST', 'localhost');
    this.clamavPort = this.configService.get<number>('CLAMAV_PORT', 3310);

    if (!this.enabled) {
      this.logger.warn('[FileScan] 扫描模式=SKIP — 生产环境请务必开启!');
    } else {
      this.logger.log(`[FileScan] 已启用 (host=${this.clamavHost}:${this.clamavPort})`);
    }
  }

  /**
   * 扫描文件 Buffer
   * @throws BadRequestException 当文件被检测为恶意时
   */
  async scan(
    buffer: Buffer,
    fileName?: string
  ): Promise<{ clean: boolean; scannedAt: Date; skipped?: boolean }> {
    if (!this.enabled) {
      return { clean: true, scannedAt: new Date() };
    }

    if (!buffer || buffer.length === 0) {
      throw new BadRequestException({ code: 'EMPTY_FILE', message: '空文件无法扫描' });
    }

    // 文件大小限制: 50MB
    const maxSize = 50 * 1024 * 1024;
    if (buffer.length > maxSize) {
      throw new BadRequestException({
        code: 'FILE_TOO_LARGE',
        message: `文件过大 (${(buffer.length / 1024 / 1024).toFixed(2)}MB)，最大允许 50MB`,
      });
    }

    try {
      // 尝试连接 ClamAV daemon
      const result = await this.scanWithClamd(buffer);

      if (!result.clean) {
        this.logger.error(
          `[FileScan] 恶意文件 detected! name=${fileName || 'unknown'}, virus=${result.virusName}`
        );
        throw new BadRequestException({
          code: 'FILE_INFECTED',
          message: '文件包含恶意内容，上传被拒绝',
          details: { virusName: result.virusName },
        });
      }

      return { clean: true, scannedAt: new Date() };
    } catch (e) {
      if (e instanceof BadRequestException) throw e;

      // ClamAV 连接失败时的策略：
      // 生产环境：拒绝上传（fail-closed）
      // 开发环境：放行并警告
      const isProduction = process.env.NODE_ENV === 'production';
      if (isProduction) {
        this.logger.error(
          `[FileScan] ClamAV 不可用，生产环境拒绝上传`,
          e instanceof Error ? e.stack : e
        );
        throw new BadRequestException({
          code: 'SCAN_UNAVAILABLE',
          message: '文件扫描服务暂时不可用，请稍后重试',
        });
      }

      this.logger.warn(
        `[FileScan] ClamAV 不可用，开发环境跳过扫描`,
        e instanceof Error ? e.message : e
      );
      return { clean: true, scannedAt: new Date(), skipped: true };
    }
  }

  /**
   * 通过 TCP socket 连接 ClamAV daemon (clamd 协议)
   * 参考: https://docs.clamav.net/manual/usage/scanning.html#clamd-socket
   */
  private async scanWithClamd(buffer: Buffer): Promise<{ clean: boolean; virusName?: string }> {
    return new Promise((resolve, reject) => {
      const net = require('net');
      const client = new net.Socket();

      const timeout = setTimeout(() => {
        client.destroy();
        reject(new Error('ClamAV connection timeout'));
      }, 30000); // 30s 超时

      client.connect(this.clamavPort, this.clamavHost, () => {
        // 发送 INSTREAM 命令
        client.write('zINSTREAM\0');

        // 分块发送数据 (chunk size <= streamMaxLength)
        const chunkSize = 1024 * 1024; // 1MB chunks
        let offset = 0;

        const sendChunk = () => {
          if (offset >= buffer.length) {
            // 发送结束标记 (size=0 的 chunk)
            const endBuf = Buffer.alloc(4);
            endBuf.writeUInt32BE(0, 0);
            client.write(endBuf);
            return;
          }

          const end = Math.min(offset + chunkSize, buffer.length);
          const chunk = buffer.slice(offset, end);

          // ClamAV INSTREAM 格式: 4 bytes big-endian length + data
          const prefix = Buffer.alloc(4);
          prefix.writeUInt32BE(chunk.length, 0);
          client.write(Buffer.concat([prefix, chunk]));

          offset = end;
          sendChunk();
        };

        sendChunk();
      });

      let responseData = '';

      client.on('data', (data: Buffer) => {
        responseData += data.toString();

        // 检查是否收到完整响应
        if (responseData.includes('\n') || responseData.includes('\0')) {
          clearTimeout(timeout);
          client.destroy();

          // 解析响应:
          // OK -> "stream: OK"
          // FOUND -> "stream: <virus_name> FOUND"
          // ERROR -> "stream: <error_message>"
          const line = responseData.trim().replace(/\0/g, '');

          if (line.endsWith('FOUND')) {
            const virusMatch = line.match(/:\s*(.+?)\s+FOUND/);
            resolve({ clean: false, virusName: virusMatch ? virusMatch[1] : 'unknown' });
          } else if (line.endsWith('OK')) {
            resolve({ clean: true });
          } else {
            reject(new Error(`ClamAV error: ${line}`));
          }
        }
      });

      client.on('error', (err: Error) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  /**
   * 允许的 MIME 类型白名单
   */
  static ALLOWED_MIME_TYPES = new Set([
    // 图片
    'image/jpeg',
    'image/png',
    'image/gif',
    'image/webp',
    'image/svg+xml',
    // 文档
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    // 压缩包
    'application/zip',
    'application/x-rar-compressed',
    'application/x-7z-compressed',
    // 其他
    'text/plain',
    'text/csv',
    'application/json',
  ]);

  /**
   * 校验文件类型是否在白名单中
   */
  static validateMimeType(mimeType: string): boolean {
    return FileScanService.ALLOWED_MIME_TYPES.has(mimeType);
  }
}
