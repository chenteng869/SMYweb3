import type { ComponentType, SVGProps } from 'react';
import {
  LayoutDashboard, Smartphone, Video, Radio, Trophy,
  Bot, Coins, CreditCard, FileText, Bell, Settings,
  Upload, Play, Brain, Wallet, UserCircle, BarChart3,
} from 'lucide-react';

export type LucideIcon = ComponentType<SVGProps<SVGSVGElement>>;

export interface MenuItem {
  key: string;
  label: string;
  path: string;
  icon: LucideIcon;
  badge?: string;
}

// 客户工作台菜单 — 11个核心模块（精简自Admin的27个模块）
export const CLIENT_MENU: MenuItem[] = [
  { key: 'workspace', label: '工作台', path: '/workspace', icon: LayoutDashboard },

  // === 核心操作区 ===
  { key: 'vmos', label: '☁️ 云手机管理', path: '/vmos-cloud', icon: Smartphone },
  { key: 'video-upload', label: '📹 短视频上传', path: '/video-upload', icon: Upload },
  { key: 'live-stream', label: '📡 直播开播', path: '/live-stream', icon: Radio },

  // === 资产与收益 ===
  { key: 'dlc', label: '🏆 DLC 等级', path: '/dlc-level', icon: Trophy },
  { key: 'ai-tokens', label: '🤖 AI 助手 & Tokens', path: '/ai-assistant', icon: Bot },
  { key: 'dvsf', label: '💰 DVSF 分红', path: '/dvsf-dividend', icon: Coins },

  // === 业务工具 ===
  { key: 'orders', label: '📦 订单中心', path: '/orders', icon: CreditCard },
  { key: 'documents', label: '📄 文档中心', path: '/documents', icon: FileText },

  // === 消息与设置 ===
  { key: 'notifications', label: '🔔 消息中心', path: '/notifications', icon: Bell },
  { key: 'settings', label: '⚙️ 账户设置', path: '/settings', icon: Settings },
];

export const APP_NAME = 'WOPC 创业家';
export const APP_SUBTITLE = '我的工作台';

export const PAGE_TITLES: Record<string, string> = {
  '/workspace': '工作台',
  '/vmos-cloud': '云手机管理',
  '/video-upload': '短视频上传',
  '/live-stream': '直播开播',
  '/dlc-level': 'DLC 等级体系',
  '/ai-assistant': 'AI 助手',
  '/dvsf-dividend': 'DVSF 分红',
  '/orders': '订单中心',
  '/documents': '文档中心',
  '/notifications': '消息中心',
  '/settings': '账户设置',
};
