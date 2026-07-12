// H5 App 统一 API 客户端（轻量版）
// 适用于移动端场景，支持超时控制、自动重试、Token 注入、请求去重等基础能力

const API_BASE = import.meta.env.VITE_API_BASE || '/api';
const DEFAULT_TIMEOUT = 10000; // 移动端默认 10s（比 PC 端短）
const MAX_RETRIES = 1; // 最大重试次数

interface H5ApiClientConfig {
  baseUrl: string;
  timeout?: number; // 默认 10000ms
}

// Track pending requests for deduplication
const pendingRequests = new Map<string, AbortController>();

class H5ApiClient {
  private config: H5ApiClientConfig;

  constructor(config?: Partial<H5ApiClientConfig>) {
    this.config = {
      baseUrl: API_BASE,
      timeout: DEFAULT_TIMEOUT,
      ...config,
    };
  }

  private getToken(): string | null {
    return localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
  }

  private getLocale(): string {
    return localStorage.getItem('wopc_locale') || 'zh-CN';
  }

  async request<T>(path: string, options?: RequestInit & { _retryCount?: number }): Promise<T> {
    const url = `${this.config.baseUrl}${path}`;
    const token = this.getToken();
    const locale = this.getLocale();
    const retryCount = options?._retryCount || 0;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Accept-Language': locale,
      // Request ID for tracing
      'X-Request-ID': crypto.randomUUID?.() || Math.random().toString(36).slice(2),
      ...(options?.headers as Record<string, string>),
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    // Abort controller for timeout and deduplication
    const controller = new AbortController();
    
    // Check for duplicate requests (for POST/PUT/PATCH only)
    const isMutation = options?.method && ['POST', 'PUT', 'PATCH'].includes(options.method);
    const dedupKey = isMutation ? `${options.method}:${url}` : null;
    
    if (dedupKey && pendingRequests.has(dedupKey)) {
      // Abort existing duplicate request
      pendingRequests.get(dedupKey)?.abort();
    }
    
    if (dedupKey) {
      pendingRequests.set(dedupKey, controller);
    }

    const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

    try {
      const response = await fetch(url, {
        ...options,
        headers,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      
      // Clean up dedup tracking
      if (dedupKey) {
        pendingRequests.delete(dedupKey);
      }

      if (response.status === 401) {
        localStorage.removeItem('access_token');
        sessionStorage.removeItem('access_token');
        window.location.href = '/login';
        throw new Error('UNAUTHORIZED');
      }

      if (!response.ok) {
        const errorBody = await response.json().catch(() => ({}));
        const error = new Error(errorBody.message || `HTTP ${response.status}`);
        (error as any).status = response.status;
        (error as any).code = errorBody.code || `HTTP_${response.status}`;
        throw error;
      }

      return response.json();
    } catch (error: any) {
      clearTimeout(timeoutId);
      
      // Clean up dedup tracking on error
      if (dedupKey) {
        pendingRequests.delete(dedupKey);
      }
      
      // Retry on network errors (not abort/timeout/auth)
      const shouldRetry = 
        retryCount < MAX_RETRIES && 
        error.name !== 'AbortError' && 
        !error.message.includes('abort') &&
        error.message !== 'UNAUTHORIZED' &&
        error.message !== 'REQUEST_TIMEOUT';

      if (shouldRetry) {
        // Exponential backoff: wait 500ms * (retryCount + 1)
        await new Promise(resolve => setTimeout(resolve, 500 * (retryCount + 1)));
        return this.request<T>(path, { ...options, _retryCount: retryCount + 1 });
      }

      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new Error('REQUEST_TIMEOUT');
      }
      
      throw error;
    }
  }

  get<T>(path: string, params?: Record<string, any>): Promise<T> {
    const query = params ? '?' + new URLSearchParams(params).toString() : '';
    return this.request<T>(`${path}${query}`);
  }

  post<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'POST', body: data ? JSON.stringify(data) : undefined });
  }

  put<T>(path: string, data?: unknown): Promise<T> {
    return this.request<T>(path, { method: 'PUT', body: data ? JSON.stringify(data) : undefined });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export const h5ApiClient = new H5ApiClient();
export default h5ApiClient;
export type { H5ApiClientConfig };
export { API_BASE };
