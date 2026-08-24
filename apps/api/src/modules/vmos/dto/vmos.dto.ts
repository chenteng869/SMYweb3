import { IsOptional, IsString, IsInt, Min } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';

/**
 * 设备列表查询 DTO
 * 支持分页和状态筛选
 */
export class DeviceQueryDto {
  @ApiPropertyOptional({ description: '页码', default: 1, example: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageNumber?: number;

  @ApiPropertyOptional({ description: '每页数量', default: 20, example: 20 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  pageSize?: number;

  @ApiPropertyOptional({
    description: '设备状态筛选',
    enum: ['running', 'stopped', 'error', 'starting', 'stopping'],
    example: 'running',
  })
  @IsOptional()
  @IsString()
  status?: string;
}

/**
 * 设备操作 DTO
 * 用于启动、停止、重启等操作
 */
export class DeviceActionDto {
  @ApiPropertyOptional({ description: '设备ID', example: 'vmos-001' })
  @IsOptional()
  @IsString()
  deviceId?: string;
}
