import { NavLink } from 'react-router-dom';
import { Home, Building2, Fingerprint, Receipt, User } from 'lucide-react';

const tabs = [
  { to: '/dashboard', icon: Home, label: '首页' },
  { to: '/enterprise/companies', icon: Building2, label: '企业' },
  { to: '/did', icon: Fingerprint, label: '身份' },
  { to: '/orders/list', icon: Receipt, label: '订单' },
  { to: '/profile/info', icon: User, label: '我的' },
];

export default function MobileTabBar() {
  return (
    <nav className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white border-t border-border safe-area-inset-bottom">
      <div className="grid grid-cols-5 h-14">
        {tabs.map((tab) => (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.to === '/dashboard'}
            className={({ isActive }) =>
              `flex flex-col items-center justify-center gap-0.5 text-[11px] transition-colors ${
                isActive ? 'text-primary' : 'text-muted-foreground'
              }`
            }
          >
            <tab.icon className="w-5 h-5" />
            <span>{tab.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
