import { Injectable, Logger } from '@nestjs/common';
import { BaseProviderFactory } from '../../../common/providers/base-provider.factory';
import { StorageProvider } from './storage-provider.interface';
import { LocalStorageProvider } from './local-storage.provider';

/**
 * Storage Provider 工厂
 *
 * 继承 BaseProviderFactory，提供存储渠道的统一管理
 * 根据 STORAGE_PROVIDER 环境变量选择默认 Provider（默认 "local"）
 */
@Injectable()
export class StorageProviderFactory extends BaseProviderFactory<StorageProvider> {
  private readonly logger = new Logger(StorageProviderFactory.name);

  constructor(private readonly localStorageProvider: LocalStorageProvider) {
    super();

    // 注册内置 Provider
    this.register('local', localStorageProvider);

    // 预留 minio/s3/oss 扩展点（可在子类或配置中注册）
    const defaultName = process.env.STORAGE_PROVIDER || 'local';

    this.logger.log(
      `[StorageProviderFactory] 初始化完成 | default=${defaultName} | available=[${this.getAvailable().join(', ')}]`
    );
  }

  /**
   * 获取默认 Storage Provider
   */
  getDefault(): StorageProvider {
    return super.getDefault('STORAGE_PROVIDER', 'local');
  }
}
