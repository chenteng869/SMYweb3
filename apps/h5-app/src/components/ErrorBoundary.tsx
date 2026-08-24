import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

/**
 * 移动端全局错误边界组件
 * 捕获子组件渲染异常，显示友好的移动端错误页面
 */
class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack);

    // TODO: 接入 Sentry/Raven 后取消注释
    // Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack } } });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '32px 24px',
          backgroundColor: '#f8fafc',
          fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
          textAlign: 'center',
        }}>
          <div style={{ fontSize: '56px', marginBottom: 20 }}>⚠️</div>
          <h1 style={{ fontSize: 20, fontWeight: 600, color: '#1e293b', marginBottom: 8 }}>
            页面出现异常
          </h1>
          <p style={{ fontSize: 14, color: '#64748b', lineHeight: 1.6, marginBottom: 32, maxWidth: 300 }}>
            {this.state.error?.message || '未知错误，请重试'}
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, width: '100%', maxWidth: 280 }}>
            <button
              onClick={this.handleReset}
              style={{
                width: '100%',
                padding: '14px 24px',
                border: 'none',
                borderRadius: 12,
                backgroundColor: '#2563eb',
                color: 'white',
                fontSize: 16,
                fontWeight: 500,
                cursor: 'pointer',
                minHeight: 48,
              }}
            >
              重试
            </button>
            <button
              onClick={() => window.location.href = '/'}
              style={{
                width: '100%',
                padding: '14px 24px',
                border: '1px solid #e2e8f0',
                borderRadius: 12,
                backgroundColor: 'white',
                color: '#475569',
                fontSize: 16,
                fontWeight: 500,
                cursor: 'pointer',
                minHeight: 48,
              }}
            >
              返回首页
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
