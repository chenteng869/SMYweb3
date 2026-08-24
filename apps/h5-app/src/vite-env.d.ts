/// <reference types="vite/client" />

interface ImportMetaEnv {
  /**
   * 强制覆盖 Service Worker 注册行为
   * - 'true'  → 强制注册（dev/prod 都注册）
   * - 'false' → 强制不注册
   * - 未设置  → dev 默认 false，prod 默认 true
   */
  readonly VITE_ENABLE_SW?: 'true' | 'false';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
