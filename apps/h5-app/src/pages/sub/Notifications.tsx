import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import type { PanInfo } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import {
  Bell,
  CheckCircle,
  AlertTriangle,
  Info,
  ChevronRight,
  CheckCheck,
  Archive,
  Sparkles,
  ShoppingBag,
  Shield,
  TrendingUp,
  Award,
  X,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import Skeleton from '@/components/shared/Skeleton';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/store';
import { cn } from '@/lib/utils';
import type { Notification } from '@/types';
import { h5 } from '@/lib/api';

// ============================
// Enhanced Notification Type
// ============================
type NotifCategory = 'system' | 'business' | 'ai';

interface EnhancedNotification extends Notification {
  category: NotifCategory;
  time: string;
}

// ============================
// Category Config
// ============================
const categoryConfigBase: Record<NotifCategory, { color: string; bg: string }> = {
  system: { color: 'text-teal', bg: 'bg-teal/10' },
  business: { color: 'text-warning', bg: 'bg-warning/10' },
  ai: { color: 'text-coral', bg: 'bg-coral/10' },
};

const typeIconConfig: Record<string, { icon: typeof Info; color: string; bg: string }> = {
  success: { icon: CheckCircle, color: 'text-teal', bg: 'bg-teal/10' },
  warning: { icon: AlertTriangle, color: 'text-warning', bg: 'bg-warning/10' },
  info: { icon: Info, color: 'text-coral', bg: 'bg-coral/10' },
  error: { icon: AlertTriangle, color: 'text-danger', bg: 'bg-danger/10' },
};

// ============================
// Filter Tabs
// ============================
const filterTabsBase = [
  { id: 'all' },
  { id: 'system' },
  { id: 'business' },
  { id: 'ai' },
] as const;

// ============================
// Date Grouping Helper
// ============================
function formatTime(timestamp?: string): string {
  if (!timestamp) return '';
  const date = new Date(timestamp);
  return new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit' }).format(date);
}

function getDateGroup(timestamp: string, t: TFunction): string {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return t('notifications.today', 'Today');
  if (diffDays === 1) return t('notifications.yesterday', 'Yesterday');
  if (diffDays < 7) return t('notifications.daysAgo', '{{days}} days ago', { days: diffDays });
  return date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });
}

// ============================
// Swipeable Notification Item
// ============================
interface SwipeableItemProps {
  notification: EnhancedNotification;
  index: number;
  onDismiss: (id: string) => void;
  onRead: (id: string) => void;
  categoryLabels: Record<NotifCategory, string>;
}

function SwipeableNotificationItem({ notification, index, onDismiss, onRead, categoryLabels }: SwipeableItemProps) {
  const x = useRef(0);
  const typeConf = typeIconConfig[notification.type];
  const catConf = categoryConfigBase[notification.category];
  const Icon = typeConf.icon;

  const handleDragEnd = (_: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -80) {
      onDismiss(notification.id);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: -20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -100, height: 0, marginBottom: 0 }}
      transition={{ delay: 0.04 * index, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="relative overflow-hidden rounded-md"
    >
      {/* Swipe Background (Dismiss) */}
      <div className="absolute inset-0 flex items-center justify-end pr-5 bg-danger/90">
        <Archive size={20} className="text-white" />
      </div>

      {/* Foreground */}
      <motion.div
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.15}
        onDragEnd={handleDragEnd}
        onDrag={(_, info) => {
          x.current = info.offset.x;
        }}
        style={{ x: 0 }}
        whileTap={{ scale: 0.98 }}
        onClick={() => onRead(notification.id)}
        className="relative z-10"
      >
        <Card
          variant={notification.read ? 'default' : 'interactive'}
          padding="md"
          className={cn(!notification.read && 'border-l-[3px] border-l-coral')}
        >
          <div className="flex items-start gap-3">
            {/* Icon */}
            <div
              className={cn(
                'w-9 h-9 rounded-lg flex items-center justify-center shrink-0',
                typeConf.bg
              )}
            >
              <Icon size={18} className={typeConf.color} />
            </div>
            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                {/* Category Badge */}
                <span
                  className={cn(
                    'text-[9px] px-1.5 py-0.5 rounded-sm font-medium',
                    catConf.bg,
                    catConf.color
                  )}
                >
                  {categoryLabels[notification.category]}
                </span>
                <h3
                  className={cn(
                    'text-body-sm truncate',
                    notification.read ? 'text-text-secondary' : 'text-text-primary font-medium'
                  )}
                >
                  {notification.title}
                </h3>
                {!notification.read && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-2 h-2 rounded-full bg-coral shrink-0"
                  />
                )}
              </div>
              <p className="text-caption text-text-muted mt-1 line-clamp-2">
                {notification.message}
              </p>
              <p className="text-[10px] text-text-muted mt-1.5">{notification.time}</p>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}

// ============================
// Empty State
// ============================
interface EmptyStateProps {
  t: TFunction;
}
function EmptyState({ t }: EmptyStateProps) {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="flex flex-col items-center justify-center py-20"
    >
      <motion.div
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', damping: 15 }}
        className="w-20 h-20 rounded-full bg-bg-elevated flex items-center justify-center mb-4"
      >
        <Bell size={32} className="text-text-muted" />
      </motion.div>
      <h3 className="text-h4 text-text-primary mb-1">{t('notifications.empty')}</h3>
      <p className="text-body-sm text-text-muted">{t('notifications.emptyHint')}</p>
    </motion.div>
  );
}

// ============================
// Main Component
// ============================
export default function Notifications() {
  const { t } = useTranslation();
  usePageTitle(t('notifications.title'));
  const navigate = useNavigate();
  const [activeFilter, setActiveFilter] = useState<string>('all');
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(new Set());
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<EnhancedNotification[]>([]);

  // Translated constants via useMemo
  const categoryLabels = useMemo<Record<NotifCategory, string>>(() => ({
    system: t('notifications.categorySystem', 'System'),
    business: t('notifications.categoryBusiness', 'Business'),
    ai: t('notifications.categoryAI', 'AI Recommendations'),
  }), [t]);

  const filterTabs = useMemo(() =>
    filterTabsBase.map((tab) => ({
      ...tab,
      label: tab.id === 'all'
        ? t('notifications.filterAll', 'All')
        : tab.id === 'system'
          ? t('notifications.categorySystem', 'System')
          : tab.id === 'business'
            ? t('notifications.categoryBusiness', 'Business')
            : t('notifications.categoryAI', 'AI Recommendations'),
    }))
  , [t]);

  // Fetch notifications from backend
  const fetchNotifications = useCallback(async () => {
    try {
      const res: any = await h5.notification.list({ limit: 50 });
      if (res && Array.isArray(res.data || res)) {
        const list = res.data || res;
        // Map backend data to EnhancedNotification format
        const mapped: EnhancedNotification[] = list.map((item: any) => ({
          id: item.id,
          title: item.title || '',
          message: item.message || item.content || '',
          type: item.type || 'info',
          read: !!item.read,
          timestamp: item.timestamp || item.created_at || new Date().toISOString(),
          actionUrl: item.actionUrl || item.action_url || undefined,
          category: (item.category || 'system') as NotifCategory,
          time: item.time || formatTime(item.timestamp || item.created_at),
        }));
        setNotifications(mapped);
      } else {
        setNotifications([]);
      }
    } catch (err) {
      console.error('Failed to fetch notifications:', err);
      setNotifications([]);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchNotifications().finally(() => {
      if (mounted) setLoading(false);
    });
    return () => { mounted = false; };
  }, [fetchNotifications]);

  const markNotificationRead = useAppStore((s) => s.markNotificationRead);

  // Filter
  const filteredNotifications = notifications.filter((n) => {
    if (dismissedIds.has(n.id)) return false;
    if (activeFilter === 'all') return true;
    return n.category === activeFilter;
  });

  const unreadCount = filteredNotifications.filter((n) => !n.read).length;

  // Group by date
  const grouped = filteredNotifications.reduce<Record<string, EnhancedNotification[]>>((acc, n) => {
    const group = getDateGroup(n.timestamp, t);
    if (!acc[group]) acc[group] = [];
    acc[group].push(n);
    return acc;
  }, {});

  const dateGroups = Object.entries(grouped);

  const handleDismiss = useCallback((id: string) => {
    setDismissedIds((prev) => new Set(prev).add(id));
  }, []);

  const handleMarkRead = useCallback(
    (id: string) => {
      markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, read: true } : n))
      );
    },
    [markNotificationRead]
  );

  const handleMarkAllRead = useCallback(async () => {
    try {
      await h5.notification.markAllRead();
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch (err) {
      console.error('Failed to mark all as read:', err);
      // Fallback: update locally
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await fetchNotifications();
    setIsRefreshing(false);
  }, [fetchNotifications]);

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -30 }}
      transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="min-h-screen"
    >
      {/* Header */}
      <TopBar
        title={t('notifications.title')}
        showBack
        rightAction={
          <div className="flex items-center gap-1">
            <motion.button
              whileTap={{ scale: 0.9 }}
              onClick={handleRefresh}
              className={cn(
                'w-10 h-10 flex items-center justify-center text-text-muted',
                isRefreshing && 'animate-spin'
              )}
            >
              <RefreshCw size={18} />
            </motion.button>
          </div>
        }
      />

      <div className="px-4 pt-4 pb-6 space-y-4">
        {/* Unread count + Mark all read */}
        <div className="flex items-center justify-between">
          <span className="text-body-sm text-text-secondary">
            {unreadCount > 0 ? t('notifications.unreadCount', '{count} unread', { count: unreadCount }) : t('notifications.allRead', 'All Read')}
          </span>
          {unreadCount > 0 && (
            <motion.button
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              whileTap={{ scale: 0.95 }}
              onClick={handleMarkAllRead}
              className="text-caption text-coral flex items-center gap-1 px-2 py-1 rounded-md hover:bg-coral/10 transition-colors"
            >
              <CheckCheck size={14} />
              {t('notifications.markAllRead', 'Mark All Read')}
            </motion.button>
          )}
        </div>

        {/* Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-bg-card rounded-md border border-white/[0.06]">
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.id;
            const count =
              tab.id === 'all'
                ? notifications.filter((n) => !n.read).length
                : notifications.filter((n) => n.category === tab.id && !n.read).length;

            return (
              <motion.button
                key={tab.id}
                whileTap={{ scale: 0.95 }}
                onClick={() => setActiveFilter(tab.id)}
                className={cn(
                  'relative flex-1 flex items-center justify-center gap-1 py-2 rounded-sm text-body-sm transition-colors',
                  isActive
                    ? 'text-text-primary font-medium'
                    : 'text-text-muted hover:text-text-secondary'
                )}
              >
                {isActive && (
                  <motion.div
                    layoutId="notifFilterTab"
                    className="absolute inset-0 bg-bg-elevated rounded-sm border border-white/[0.08]"
                    transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
                {count > 0 && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="relative z-10 text-[9px] bg-coral text-bg-dark rounded-full min-w-[16px] h-4 flex items-center justify-center px-1 font-bold"
                  >
                    {count}
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>

        {/* Notification List */}
        <AnimatePresence mode="popLayout">
          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Card key={i} padding="md">
                  <div className="flex items-start gap-3">
                    <Skeleton className="w-9 h-9 rounded-lg" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-3/4" />
                      <Skeleton className="h-3 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          ) : filteredNotifications.length === 0 ? (
            <EmptyState t={t} />
          ) : (
            <div className="space-y-4">
              {dateGroups.map(([group, items]) => (
                <div key={group} className="space-y-2">
                  {/* Date Header */}
                  <motion.h3
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-caption text-text-muted px-1 font-medium"
                  >
                    {group}
                  </motion.h3>
                  {/* Items */}
                  <div className="space-y-2">
                    <AnimatePresence>
                      {items.map((notif, i) => (
                        <SwipeableNotificationItem
                          key={notif.id}
                          notification={notif}
                          index={i}
                          onDismiss={handleDismiss}
                          onRead={handleMarkRead}
                          categoryLabels={categoryLabels}
                        />
                      ))}
                    </AnimatePresence>
                  </div>
                </div>
              ))}
            </div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
