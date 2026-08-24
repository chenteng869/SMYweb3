import { useState, useEffect } from 'react';
import { X, Smartphone } from 'lucide-react';

/**
 * App 安装提示横幅
 * - 仅在 Android + 浏览器（非 WebView）中显示
 * - 1 天内不再重复显示（localStorage）
 * - 关闭按钮永久隐藏
 */
export default function InstallBanner() {
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (typeof navigator === 'undefined') return;
    const ua = navigator.userAgent;

    // 1) 仅 Android
    if (!/Android/i.test(ua)) return;

    // 2) 排除 WebView / 已装 App
    const isWebView = /; wv\)|WebView/i.test(ua) || /WOPCSamoa/i.test(ua);
    if (isWebView) return;

    // 3) 关闭按钮：永久隐藏
    if (localStorage.getItem('install-banner-dismissed') === '1') return;

    // 4) 1 天内只显示一次
    const lastShown = parseInt(localStorage.getItem('install-banner-last-shown') || '0', 10);
    if (Date.now() - lastShown < 24 * 60 * 60 * 1000) return;

    // 5) 延迟显示，避免抢首屏
    const t = setTimeout(() => {
      setShow(true);
      localStorage.setItem('install-banner-last-shown', String(Date.now()));
    }, 1500);
    return () => clearTimeout(t);
  }, []);

  function handleDismiss() {
    setShow(false);
    localStorage.setItem('install-banner-dismissed', '1');
  }

  function handleInstall() {
    // 跳到 admin-web 的 download 页面（手机上更友好）
    const port = 5280;
    const host = window.location.hostname || '192.168.8.3';
    window.location.href = `http://${host}:${port}/download.html`;
  }

  if (!show) return null;

  return (
    <div
      className="fixed top-0 left-0 right-0 z-50"
      style={{
        background: 'linear-gradient(135deg, #0E7490 0%, #14B8A6 100%)',
        boxShadow: '0 4px 16px rgba(0,0,0,0.2)',
        animation: 'slideDown 0.3s ease-out',
      }}
    >
      <style>{`
        @keyframes slideDown { from { transform: translateY(-100%); } to { transform: translateY(0); } }
      `}</style>
      <div className="flex items-center gap-2 px-3 py-2.5 max-w-screen-sm mx-auto">
        <div
          className="w-9 h-9 rounded-lg flex items-center justify-center shrink-0"
          style={{ background: 'rgba(255,255,255,0.2)' }}
        >
          <Smartphone className="w-4.5 h-4.5 text-white" style={{ width: '18px', height: '18px' }} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-white text-[13px] font-semibold leading-tight">下载 WOPC Samoa App</div>
          <div className="text-white/80 text-[11px] leading-tight">体验更流畅的移动端</div>
        </div>
        <button
          onClick={handleInstall}
          className="px-3 py-1.5 rounded-full text-[12px] font-semibold text-[#0E7490] bg-white shrink-0"
          style={{ minWidth: '48px' }}
        >
          安装
        </button>
        <button
          onClick={handleDismiss}
          className="text-white/80 hover:text-white p-1 shrink-0"
          aria-label="关闭"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
