import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { I18nextProvider } from 'react-i18next';
import './index.css';
import App from './App';
import i18n from './locales';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nextProvider i18n={i18n}>
      <HashRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <App />
      </HashRouter>
    </I18nextProvider>
  </StrictMode>,
);

// Service Worker 注册策略
// - dev 模式：**先清理旧 SW，再不注册新 SW**（避免 HMR / dev server 挂掉时返回旧缓存导致"假白屏"）
// - prod 模式：默认**注册**（离线兜底 / 二次访问加速）
// - 强制覆盖：设 VITE_ENABLE_SW=true（dev 也注册）或 VITE_ENABLE_SW=false（prod 也禁用）
// - 调试：DevTools → Application → Service Workers → Unregister
const enableSW = (() => {
  const flag = import.meta.env.VITE_ENABLE_SW;
  if (flag === 'true' || flag === 'false') return flag === 'true';
  return import.meta.env.PROD; // dev 默认 false，prod 默认 true
})();

async function nukeAllServiceWorkers() {
  if (!('serviceWorker' in navigator)) return;
  try {
    const regs = await navigator.serviceWorker.getRegistrations();
    await Promise.all(regs.map((r) => r.unregister()));
    // 清空 wopc-* 缓存
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith('wopc-')).map((n) => caches.delete(n))
      );
    }
    if (regs.length > 0) {
      console.info(`[SW] dev mode: unregistered ${regs.length} stale service worker(s)`);
    }
  } catch (err) {
    console.warn('[SW] cleanup failed:', err);
  }
}

if (import.meta.env.DEV) {
  // dev 模式：先杀光旧 SW（含之前生产版本残留的），永不再注册
  void nukeAllServiceWorkers();
} else if (enableSW && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        if (reg.waiting) reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        console.info('[SW] registered, scope:', reg.scope);
      })
      .catch((err) => {
        console.warn('[SW] register failed:', err);
      });
  });
} else {
  console.info('[SW] disabled (set VITE_ENABLE_SW=true to force on)');
}
