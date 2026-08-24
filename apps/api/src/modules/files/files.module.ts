import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import * as path from 'path';
import { existsSync, mkdirSync } from 'fs';
import { FilesController } from './files.controller';
import { FilesService } from './files.service';
import { PrismaService } from '../../common/prisma.service';
import { MinioService } from '../../common/services/minio.service';

// 确保上传目录存在
const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

@Module({
  imports: [
    MulterModule.register({
      dest: UPLOAD_DIR,
      limits: {
        fileSize: 10 * 1024 * 1024, // 10MB
      },
      fileFilter: (_req, file, cb) => {
        // 文件类型白名单
        const allowedMimeTypes = [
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
        ];

        const allowedExtensions = [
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
        ];

        const ext = path.extname(file.originalname).toLowerCase();

        if (allowedMimeTypes.includes(file.mimetype) && allowedExtensions.includes(ext)) {
          cb(null, true);
        } else {
          cb(new Error(`File type not allowed: ${file.mimetype} (${ext})`), false);
        }
      },
    }),
  ],
  controllers: [FilesController],
  providers: [FilesService, PrismaService, MinioService],
  exports: [FilesService],
})
export class FilesModule {}
