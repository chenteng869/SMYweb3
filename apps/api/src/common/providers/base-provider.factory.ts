/**
 * 通用 Provider 工厂基类
 *
 * SMS/KYC/Storage 各工厂继承此基类
 * 提供 register/get/getDefault/getAvailable 等通用能力
 *
 * @typeparam T Provider 类型约束
 */
export abstract class BaseProviderFactory<T> {
  protected providers: Map<string, T> = new Map();

  /**
   * 注册 Provider
   * @param name Provider 名称
   * @param provider Provider 实例
   */
  register(name: string, provider: T): void {
    if (this.providers.has(name)) {
      console.warn(`${this.constructor.name}: provider "${name}" 已存在，将覆盖`);
    }
    this.providers.set(name, provider);
  }

  /**
   * 获取指定名称的 Provider
   * @param name Provider 名称
   * @returns Provider 实例
   * @throws 如果未找到则抛出错误
   */
  get(name: string): T {
    const provider = this.providers.get(name);
    if (!provider) {
      throw new Error(
        `${this.constructor.name}: provider "${name}" not found. Available: [${Array.from(this.providers.keys()).join(', ')}]`
      );
    }
    return provider;
  }

  /**
   * 获取默认 Provider
   * @param envVar 环境变量名
   * @param fallback 未设置时的回退值
   * @returns 默认 Provider 实例
   */
  getDefault(envVar: string, fallback: string): T {
    const name = process.env[envVar] || fallback;
    return this.get(name);
  }

  /**
   * 获取所有已注册的 Provider 名称列表
   * @returns 名称数组
   */
  getAvailable(): string[] {
    return Array.from(this.providers.keys());
  }

  /**
   * 检查指定名称是否已注册
   * @param name Provider 名称
   * @returns 是否存在
   */
  has(name: string): boolean {
    return this.providers.has(name);
  }

  /**
   * 动态注销某 Provider（测试/维护时使用）
   * @param name Provider 名称
   * @returns 是否成功删除
   */
  unregister(name: string): boolean {
    return this.providers.delete(name);
  }

  /**
   * 获取所有已注册 Provider（用于遍历等场景）
   * @returns Map 的副本
   */
  getAllProviders(): Map<string, T> {
    return new Map(this.providers);
  }
}
