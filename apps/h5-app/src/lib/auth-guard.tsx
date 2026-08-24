import React from 'react';

/**
 * 认证路由守卫 — 演示模式：始终放行
 */
export function AuthGuard({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

/**
 * 已登录用户重定向 — 演示模式：始终放行
 */
export function GuestGuard({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
