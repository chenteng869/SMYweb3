import {
  Controller,
  Post,
  Get,
  Delete,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  Body,
  Res,
  NotFoundException,
  BadRequestException,
  InternalServerErrorException,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { Response } from 'express';
import * as path from 'path';
import { FilesService, FileInfo } from './files.service';
import { multerOptions } from '../../common/multer.config';
import { ApiTags, ApiOperation, ApiResponse, ApiConsumes, ApiBody } from '@nestjs/swagger';

@ApiTags('文件管理')
@Controller('files')
export class FilesController {
  constructor(private readonly filesService: FilesService) {}

  @Post('upload')
  @ApiOperation({ summary: '上传单个文件' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: '文件上传成功' })
  @ApiResponse({ status: 400, description: '文件格式或大小不符合要求' })
  @UseInterceptors(FileInterceptor('file', multerOptions))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }

    try {
      const result = await this.filesService.uploadFile(file);
      return {
        code: 200,
        message: 'File uploaded successfully',
        data: result,
      };
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }

  @Post('upload-multiple')
  @ApiOperation({ summary: '批量上传文件（最多10个）' })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        files: {
          type: 'array',
          items: {
            type: 'string',
            format: 'binary',
          },
        },
      },
    },
  })
  @ApiResponse({ status: 200, description: '文件上传成功' })
  @ApiResponse({ status: 400, description: '文件数量超过限制或格式错误' })
  @UseInterceptors(FilesInterceptor('files', 10, multerOptions))
  async uploadMultipleFiles(@UploadedFiles() files: Express.Multer.File[]) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files uploaded');
    }

    try {
      const results = await this.filesService.uploadMultipleFiles(files);
      return {
        code: 200,
        message: `${results.length} file(s) uploaded successfully`,
        data: results,
      };
    } catch (error) {
      throw new BadRequestException((error as Error).message);
    }
  }

  @Get('list')
  @ApiOperation({ summary: '获取文件列表（分页）' })
  @ApiResponse({ status: 200, description: '获取成功' })
  async getFileList(@Query('page') page?: string, @Query('pageSize') pageSize?: string) {
    const pageNum = parseInt(page) || 1;
    const size = parseInt(pageSize) || 20;

    const result = await this.filesService.getFileList(pageNum, size);
    return {
      code: 200,
      message: 'Success',
      data: result,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: '获取文件信息' })
  @ApiResponse({ status: 200, description: '获取成功' })
  @ApiResponse({ status: 404, description: '文件不存在' })
  async getFileInfo(@Param('id') id: string) {
    const fileId = parseInt(id);
    if (isNaN(fileId)) {
      throw new BadRequestException('Invalid file ID');
    }

    const fileInfo = await this.filesService.getFileById(fileId);
    if (!fileInfo) {
      throw new NotFoundException('File not found');
    }

    return {
      code: 200,
      message: 'Success',
      data: fileInfo,
    };
  }

  @Get('download/:filename')
  @ApiOperation({ summary: '下载/预览文件（通过文件名）' })
  @ApiResponse({ status: 200, description: '文件下载成功' })
  @ApiResponse({ status: 404, description: '文件不存在' })
  async downloadByFilename(@Param('filename') filename: string, @Res() res: Response) {
    // 安全检查
    if (filename.includes('..') || filename.includes('/') || filename.includes('\\')) {
      throw new BadRequestException('Invalid filename');
    }

    const filePath = this.filesService.getLocalFilePath(filename);
    if (!filePath) {
      throw new NotFoundException('File not found');
    }

    // 获取文件信息用于设置响应头
    const fs = require('fs');
    const stat = fs.statSync(filePath);

    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Disposition', `inline; filename="${encodeURIComponent(filename)}"`);

    // 根据扩展名设置 MIME 类型
    const ext = path.extname(filename).toLowerCase();
    const mimeTypes: Record<string, string> = {
      '.jpg': 'image/jpeg',
      '.jpeg': 'image/jpeg',
      '.png': 'image/png',
      '.gif': 'image/gif',
      '.webp': 'image/webp',
      '.pdf': 'application/pdf',
      '.mp4': 'video/mp4',
      '.mp3': 'audio/mpeg',
    };

    res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');

    // 创建文件流并发送
    const fileStream = fs.createReadStream(filePath);
    fileStream.pipe(res);

    // 处理流错误
    fileStream.on('error', (error: Error) => {
      console.error('Error streaming file:', error);
      if (!res.headersSent) {
        res.status(500).send({ code: 500, message: 'Error reading file' });
      }
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: '删除文件' })
  @ApiResponse({ status: 200, description: '删除成功' })
  @ApiResponse({ status: 404, description: '文件不存在' })
  async deleteFile(@Param('id') id: string) {
    const fileId = parseInt(id);
    if (isNaN(fileId)) {
      throw new BadRequestException('Invalid file ID');
    }

    try {
      await this.filesService.deleteFile(fileId);
      return {
        code: 200,
        message: 'File deleted successfully',
      };
    } catch (error) {
      if ((error as Error).message === 'File not found') {
        throw new NotFoundException('File not found');
      }
      throw new InternalServerErrorException((error as Error).message);
    }
  }
}
