/**
 * H5 App 前端安全工具（轻量版）
 * 适配移动端场景的安全防护
 */

// XSS 防护：转义 HTML 特殊字符
export function escapeHtml(str: string): string {
  if (!str) return '';
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  };
  return str.replace(/[&<>"']/g, (c) => map[c]);
}

// CSRF Token 管理
export function getCsrfToken(): string | null {
  const metaToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
  if (metaToken) return metaToken;

  const match = document.cookie.match(/(^|;)\s*csrf-token\s*=\s*([^;]+)/);
  return match ? match[2] : null;
}

// 安全日志（移动端优化）
export function securityLog(event: string, details?: Record<string, unknown>): void {
  const safeDetails = { ...details };

  // 过滤敏感字段
  const sensitiveFields = ['password', 'token', 'secret', 'credit_card', 'access_token'];
  for (const field of sensitiveFields) {
    if (field in (safeDetails as object)) {
      (safeDetails as Record<string, unknown>)[field] = '[REDACTED]';
    }
  }

  console.log(`[SECURITY-H5] ${event}`, JSON.stringify(safeDetails || {}));

  // 生产环境可集成移动端监控 SDK
  if (import.meta.env.VITE_ENV === 'production') {
    // TODO: 集成 Bugly/Sentry 等移动端监控
  }
}

// URL 安全验证
export function sanitizeUrl(url: string): string {
  if (!url) return '';

  const allowedProtocols = /^https?:\/\//i;
  if (!allowedProtocols.test(url)) {
    securityLog('INVALID_URL_PROTOCOL', { url });
    return '#';
  }

  return url.replace(/\s*javascript\s*:/gi, '');
}

// 输入清理
export function sanitizeInput(input: string): string {
  if (!input) return '';

  return input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/on\w+\s*=/gi, '')
    .replace(/javascript\s*:/gi, '');
}

// Token 存储安全封装（支持 sessionStorage 用于多标签页隔离）
export const secureStorage = {
  setItem(key: string, value: string, useSession = false): void {
    try {
      const storage = useSession ? sessionStorage : localStorage;
      storage.setItem(key, value);
    } catch (error) {
      securityLog('STORAGE_WRITE_ERROR', { key });
    }
  },

  getItem(key: string, checkSession = false): string | null {
    try {
      // 优先检查 sessionStorage
      if (checkSession) {
        const sessionValue = sessionStorage.getItem(key);
        if (sessionValue) return sessionValue;
      }
      return localStorage.getItem(key);
    } catch (error) {
      securityLog('STORAGE_READ_ERROR', { key });
      return null;
    }
  },

  removeItem(key: string): void {
    try {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    } catch (error) {
      securityLog('STORAGE_REMOVE_ERROR', { key });
    }
  },
};

export default {
  escapeHtml,
  getCsrfToken,
  securityLog,
  sanitizeUrl,
  sanitizeInput,
  secureStorage,
};
