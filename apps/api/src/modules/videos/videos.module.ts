import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'path';
import { existsSync, mkdirSync } from 'fs';
import { VideosService } from './videos.service';
import { VideosController } from './videos.controller';
import { VideoTranscodeService } from './video-transcode.service';
import { PrismaService } from '../../common/prisma.service';
import { AuditService } from '../../common/audit.service';
import { MinioService } from '../../common/services/minio.service';

const UPLOAD_DIR = './uploads/temp';
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

@Module({
  imports: [
    MulterModule.registerAsync({
      useFactory: () => ({
        storage: diskStorage({
          destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
          filename: (_req, file, cb) => {
            const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`;
            cb(null, uniqueName);
          },
        }),
        limits: { fileSize: 500 * 1024 * 1024 },
        fileFilter: (_req, file, cb) => {
          const allowedExts = [
            '.mp4',
            '.mov',
            '.avi',
            '.webm',
            '.mkv',
            '.flv',
            '.jpg',
            '.jpeg',
            '.png',
            '.webp',
          ];
          const ext = extname(file.originalname).toLowerCase();
          if (allowedExts.includes(ext)) cb(null, true);
          else cb(new Error(`不支持的文件格式: ${ext}`), false);
        },
      }),
    }),
  ],
  providers: [VideosService, VideoTranscodeService, PrismaService, AuditService, MinioService],
  controllers: [VideosController],
})
export class VideosModule {}
