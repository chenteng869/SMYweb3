import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname, join } from 'path';
import { existsSync, mkdirSync } from 'fs';

const UPLOAD_DIR = './uploads/temp';
if (!existsSync(UPLOAD_DIR)) {
  mkdirSync(UPLOAD_DIR, { recursive: true });
}

/** Multer 配置对象（用于 FileInterceptor/FilesInterceptor） */
export const multerOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`;
      cb(null, uniqueName);
    },
  }),
  limits: {
    fileSize: 500 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedVideoExts = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.flv'];
    const allowedImageExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = extname(file.originalname).toLowerCase();

    if (allowedVideoExts.includes(ext) || allowedImageExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `不支持的文件格式: ${ext}，允许的视频格式: ${allowedVideoExts.join(',')}，图片格式: ${allowedImageExts.join(',')}`
        ),
        false
      );
    }
  },
};

/** 用于 Module 注册的 Multer 模块 */
export const multerConfig = MulterModule.register(multerOptions);

/** 视频上传专用配置对象（仅允许视频文件） */
export const videoMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`;
      cb(null, uniqueName);
    },
  }),
  limits: {
    fileSize: 500 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedVideoExts = ['.mp4', '.mov', '.avi', '.webm', '.mkv', '.flv'];
    const ext = extname(file.originalname).toLowerCase();

    if (allowedVideoExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`不支持的视频格式: ${ext}，允许的格式: ${allowedVideoExts.join(',')}`), false);
    }
  },
};

/** 用于 Module 注册的视频 Multer 模块 */
export const videoMulterConfig = MulterModule.register(videoMulterOptions);

/** 图片上传专用配置对象（封面图等） */
export const imageMulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (_req, file, cb) => {
      const uniqueName = `${Date.now()}-${Math.round(Math.random() * 1e9)}${extname(file.originalname)}`;
      cb(null, uniqueName);
    },
  }),
  limits: {
    fileSize: 10 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    const allowedImageExts = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = extname(file.originalname).toLowerCase();

    if (allowedImageExts.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error(`不支持的图片格式: ${ext}，允许的格式: ${allowedImageExts.join(',')}`), false);
    }
  },
};

/** 用于 Module 注册的图片 Multer 模块 */
export const imageMulterConfig = MulterModule.register(imageMulterOptions);
