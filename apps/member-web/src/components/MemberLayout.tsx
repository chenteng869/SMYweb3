import { useState } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';
import TopBar from './TopBar';
import MobileTabBar from './MobileTabBar';

export default function MemberLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  // 判断是否在移动端底部 Tab 页
  const isMobileTabPage = [
    '/dashboard',
    '/enterprise',
    '/did',
    '/economy',
    '/orders',
    '/profile',
    '/team',
  ].some((p) => location.pathname.startsWith(p));

  return (
    <div className="flex h-screen overflow-hidden bg-gray-50">
      {/* PC侧边栏 */}
      <aside className="hidden lg:flex lg:flex-col lg:w-60 bg-white border-r border-border">
        <Sidebar />
      </aside>

      {/* 移动端侧边栏（抽屉） */}
      {sidebarOpen && (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/50 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 z-50 w-60 bg-white shadow-xl lg:hidden">
            <Sidebar onNavigate={() => setSidebarOpen(false)} />
          </aside>
        </>
      )}

      {/* 主内容区 */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <TopBar onMenuClick={() => setSidebarOpen(true)} />

        <main className="flex-1 overflow-y-auto p-4 md:p-6 pb-20 lg:pb-6">
          <Outlet />
        </main>

        {/* 移动端底部 Tab */}
        {isMobileTabPage && <MobileTabBar />}
      </div>
    </div>
  );
}
