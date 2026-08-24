/**
 * WOPC H5 App Service Worker — "Self-Destruct" v3
 *
 * 目的：把旧 SW 卸载并清空所有缓存，**恢复纯净网络行为**
 *
 * 为什么：
 * 1. dev 环境根本不该用 SW（旧 SW 缓存了死页面，造成"假白屏"）
 * 2. 用户的手机/浏览器已经注册了旧 SW，必须主动让旧 SW 自卸载
 * 3. 此 SW 自身不缓存任何东西，只在 install/activate 阶段清理历史
 *
 * 触发条件：用户访问一次 dev URL 即可生效
 * 效果：所有 wopc-static-v1 / wopc-api-v1 缓存被删，SW 注销
 *
 * 调试：DevTools → Application → Service Workers 可手动 unregister
 */

// ===== 1. Install: 立刻接管，不缓存任何东西 =====
self.addEventListener('install', (event) => {
  // 跳过等待，立即进入 activate
  self.skipWaiting();
});

// ===== 2. Activate: 清空所有旧缓存 + 自卸载 =====
self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // 1) 清空所有 wopc-* 缓存
      const names = await caches.keys();
      await Promise.all(
        names
          .filter((n) => n.startsWith('wopc-'))
          .map((n) => caches.delete(n))
      );

      // 2) 接管所有未受控页面
      await self.clients.claim();

      // 3) **自卸载**：注销自己 + 通知所有受控页面刷新
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((c) => c.navigate(c.url)); // 强制刷新受控页
      await self.registration.unregister();
    })()
  );
});

// ===== 3. Fetch: 透传给网络（绝不缓存） =====
self.addEventListener('fetch', (event) => {
  // 什么都不做，让浏览器走默认网络
  // 这样即使 SW 还没被卸载，行为也是"穿过去"
});
