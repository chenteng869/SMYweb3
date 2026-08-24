import { Module } from '@nestjs/common';
import { LlmProviderFactory } from './providers/index';

/**
 * 之前 LlmProviderFactory 只在 AcquisitionModule 里被直接声明为 provider、没有
 * export，导致其他模块想用只能各自重新声明一份（NestJS 会实例化出互不相干的多份，
 * 各自独立读一遍环境变量）。这里把它收敛成一个共享模块，全仓库只有一个真正的单例。
 */
@Module({
  providers: [LlmProviderFactory],
  exports: [LlmProviderFactory],
})
export class LlmModule {}
