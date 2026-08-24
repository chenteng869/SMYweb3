import { NavLink, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  Building2,
  Fingerprint,
  Coins,
  Receipt,
  Users,
  LogOut,
  ChevronLeft,
} from 'lucide-react';
import { useAuthStore } from '@/store/auth';

interface Props {
  onNavigate?: () => void;
}

const menuItems = [
  { to: '/dashboard', icon: LayoutDashboard, label: '仪表盘' },
  { to: '/profile/info', icon: User, label: '个人中心' },
  { to: '/enterprise/companies', icon: Building2, label: '我的企业' },
  { to: '/did', icon: Fingerprint, label: 'DID身份' },
  { to: '/economy/dvc', icon: Coins, label: '经济体系' },
  { to: '/orders/list', icon: Receipt, label: '订单支付' },
  { to: '/team/dashboard', icon: Users, label: '团队管理' },
];

export default function Sidebar({ onNavigate }: Props) {
  const navigate = useNavigate();
  const logout = useAuthStore((s) => s.logout);
  const user = useAuthStore((s) => s.user);

  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="flex items-center gap-2 px-4 h-16 border-b border-border shrink-0">
        <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center text-primary-foreground font-bold text-sm">
          W
        </div>
        <span className="font-semibold text-lg">WOPC</span>
        <button
          onClick={() => navigate(-1)}
          className="ml-auto lg:hidden p-1 rounded hover:bg-muted"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
      </div>

      {/* 用户信息卡片 */}
      {user && (
        <div className="mx-3 mt-3 p-3 rounded-lg bg-gradient-to-r from-blue-500 to-indigo-600 text-white">
          <div className="text-sm opacity-80">欢迎回来</div>
          <div className="font-medium truncate">{user.name}</div>
          <div className="text-xs mt-1 opacity-80">Lv.{user.dlcLevel}</div>
        </div>
      )}

      {/* 导航菜单 */}
      <nav className="flex-1 overflow-y-auto py-2 px-2 space-y-0.5">
        {menuItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/dashboard'}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2 rounded-md text-sm transition-colors ${
                isActive
                  ? 'bg-primary/10 text-primary font-medium'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              }`
            }
          >
            <item.icon className="w-[18px] h-[18px] shrink-0" />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      {/* 底部退出 */}
      <div className="border-t border-border p-2 shrink-0">
        <button
          onClick={() => { logout(); navigate('/login'); }}
          className="flex items-center gap-3 w-full px-3 py-2 rounded-md text-sm text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
        >
          <LogOut className="w-[18px] h-[18px]" />
          <span>退出登录</span>
        </button>
      </div>
    </div>
  );
}
