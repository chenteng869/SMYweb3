import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShoppingBag,
  Gift,
  CreditCard,
  Tag,
  Megaphone,
  ShieldCheck,
  CheckCheck,
  Filter,
  Search,
  X,
  ChevronDown,
  Inbox,
  Sparkles,
  Clock,
} from 'lucide-react';

/* ─── API stub ─── */
const api = {
  notification: {
    list: (_params?: Record<string, unknown>) => Promise.resolve(null),
    markRead: (ids: string[]) => Promise.resolve({ success: true }),
    markAllRead: () => Promise.resolve({ success: true }),
  },
};

type NotifType = 'all' | 'unread' | 'system' | 'order' | 'activity';

interface MessageItem {
  id: string;
  title: string;
  preview: string;
  time: string;
  timestamp: string;
  isRead: boolean;
  type: 'system' | 'order' | 'activity';
}

const TYPE_CONFIG: Record<
  string,
  { icon: React.ComponentType<{ size?: number; className?: string }>; color: string; bg: string; label: string }
> = {
  system: { icon: Info, color: 'text-blue-600', bg: 'bg-blue-50', label: '系统' },
  order: { icon: ShoppingBag, color: 'text-amber-600', bg: 'bg-amber-50', label: '订单' },
  activity: { icon: Gift, color: 'text-emerald-600', bg: 'bg-emerald-50', label: '活动' },
};

const FILTER_TABS: { key: NotifType; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'unread', label: '未读' },
  { key: 'system', label: '系统' },
  { key: 'order', label: '订单' },
  { key: 'activity', label: '活动' },
];

const MOCK_MESSAGES: MessageItem[] = [
  {
    id: 'msg_001',
    title: '系统维护通知',
    preview:
      '平台将于 2026年6月20日 02:00-06:00 进行系统升级维护，届时部分服务将暂时不可用。',
    time: '10 分钟前',
    timestamp: '2026-06-17T22:10:00',
    isRead: false,
    type: 'system',
  },
  {
    id: 'msg_002',
    title: '订单支付成功',
    preview:
      '您的订单 ORD-202606170001「萨摩亚公司注册服务」已支付成功，金额 $2,999.00 USD。',
    time: '30 分钟前',
    timestamp: '2026-06-17T21:40:00',
    isRead: false,
    type: 'order',
  },
  {
    id: 'msg_003',
    title: 'DLC 等级提升提醒',
    preview:
      '恭喜！您已完成「发布自媒体内容」任务，获得 100 XP 奖励。距离下一等级还差 550 XP。',
    time: '1 小时前',
    timestamp: '2026-06-17T21:00:00',
    isRead: false,
    type: 'system',
  },
  {
    id: 'msg_004',
    title: '新用户专享福利',
    preview:
      '限时福利！完成首次 AI 对话即可获得 500 Token 赠送奖励，活动截止至本月底。',
    time: '2 小时前',
    timestamp: '2026-06-17T20:00:00',
    isRead: false,
    type: 'activity',
  },
  {
    id: 'msg_005',
    title: '订单处理中',
    preview:
      '您的订单 ORD-202606160002「香港汇丰银行开户」正在处理中，预计 3-5 个工作日完成。',
    time: '昨天 14:20',
    timestamp: '2026-06-16T14:20:00',
    isRead: true,
    type: 'order',
  },
  {
    id: 'msg_006',
    title: 'DVSF 分红到账通知',
    preview:
      '您 5 月度的 DVSF 分红 $185.00 已到账，请查看分红详情页面确认。',
    time: '昨天 09:15',
    timestamp: '2026-06-16T09:15:00',
    isRead: true,
    type: 'system',
  },
  {
    id: 'msg_007',
    title: '安全登录提醒',
    preview:
      '检测到您的账号在新设备上登录，如非本人操作请立即修改密码并联系客服。',
    time: '昨天 08:30',
    timestamp: '2026-06-16T08:30:00',
    isRead: true,
    type: 'system',
  },
  {
    id: 'msg_008',
    title: '邀请好友奖励到账',
    preview:
      '您邀请的好友已完成注册认证，奖励 300 XP 已发放至您的账户。继续邀请可获得更多奖励！',
    time: '3 天前',
    timestamp: '2026-06-14T16:45:00',
    isRead: true,
    type: 'activity',
  },
];

export default function MessageCenter() {
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [activeFilter, setActiveFilter] = useState<NotifType>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    api.notification.list().then((data) => {
      if (Array.isArray(data)) setMessages(data);
    });
  }, []);

  const msgList = messages.length > 0 ? messages : MOCK_MESSAGES;

  const filteredMessages = msgList.filter((msg) => {
    const matchesFilter =
      activeFilter === 'all' ||
      (activeFilter === 'unread' && !msg.isRead) ||
      msg.type === activeFilter;
    const matchesSearch =
      !searchQuery ||
      msg.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      msg.preview.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesFilter && matchesSearch;
  });

  const unreadCount = filteredMessages.filter((m) => !m.isRead).length;

  const handleMarkRead = (id: string) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isRead: true } : m))
    );
    api.notification.markRead([id]);
  };

  const handleMarkAllRead = () => {
    setMessages((prev) => prev.map((m) => ({ ...m, isRead: true })));
    api.notification.markAllRead();
  };

  const handleToggleExpand = (id: string) => {
    setExpandedId(expandedId === id ? null : id);
    if (!msgList.find((m) => m.id === id)?.isRead) {
      handleMarkRead(id);
    }
  };

  // Group by date
  const dateGroups = filteredMessages.reduce<
    Record<string, MessageItem[]>
  >((acc, msg) => {
    const date = new Date(msg.timestamp);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    let groupKey: string;
    if (diffDays === 0) groupKey = '今天';
    else if (diffDays === 1) groupKey = '昨天';
    else if (diffDays < 7) groupKey = `${diffDays} 天前`;
    else groupKey = date.toLocaleDateString('zh-CN', { month: 'short', day: 'numeric' });

    if (!acc[groupKey]) acc[groupKey] = [];
    acc[groupKey].push(msg);
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-violet-50 to-purple-50/60 border-b border-violet-100">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-100 flex items-center justify-center">
                <Inbox size={22} className="text-violet-600" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">消息中心</h1>
                <p className="text-sm text-gray-500">系统通知 · 订单动态 · 活动消息</p>
              </div>
            </div>
            {unreadCount > 0 && (
              <motion.span
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className="px-3 py-1 rounded-full bg-red-500 text-white text-xs font-bold"
              >
                {unreadCount} 条未读
              </motion.span>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-6 space-y-5">
        {/* ═══ TOOLBAR: Filter + Search + Mark All Read ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-3"
        >
          {/* Filter Tabs */}
          <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-xl w-fit">
            {FILTER_TABS.map((tab) => {
              const isActive = activeFilter === tab.key;
              const count =
                tab.key === 'all'
                  ? undefined
                  : tab.key === 'unread'
                  ? msgList.filter((m) => !m.isRead).length
                  : msgList.filter((m) => m.type === tab.key).length;
              return (
                <button
                  key={tab.key}
                  onClick={() => setActiveFilter(tab.key)}
                  className={`relative flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'text-white'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="notifFilterBg"
                      className="absolute inset-0 bg-[#3B82F6] rounded-lg"
                      transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                  {count !== undefined && count > 0 && (
                    <span
                      className={`relative z-10 text-[10px] px-1.5 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white/25 text-white'
                          : 'bg-gray-200 text-gray-500'
                      }`}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Search + Actions row */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索消息标题或内容..."
                className="w-full h-10 pl-10 pr-4 rounded-xl border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2"
                >
                  <X size={14} className="text-gray-400 hover:text-gray-600" />
                </button>
              )}
            </div>
            {unreadCount > 0 && (
              <motion.button
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                onClick={handleMarkAllRead}
                className="shrink-0 flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
              >
                <CheckCheck size={14} />
                全部已读
              </motion.button>
            )}
          </div>
        </motion.div>

        {/* ═══ MESSAGE LIST ═══ */}
        <AnimatePresence mode="wait">
          {filteredMessages.length === 0 ? (
            /* Empty State */
            <motion.div
              key="empty"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="py-20 text-center"
            >
              <motion.div
                initial={{ y: 10 }}
                animate={{ y: 0 }}
                transition={{ type: 'spring', damping: 15 }}
                className="w-24 h-24 mx-auto rounded-3xl bg-gray-50 flex items-center justify-center mb-5"
              >
                <Bell size={40} className="text-gray-300" />
              </motion.div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                暂无消息
              </h3>
              <p className="text-sm text-gray-400">
                当您有新消息时，会显示在这里
              </p>
            </motion.div>
          ) : (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-6"
            >
              {Object.entries(dateGroups).map(([groupLabel, items]) => (
                <div key={groupLabel}>
                  {/* Date Group Header */}
                  <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2 px-1">
                    {groupLabel}
                  </h3>
                  <div className="space-y-2">
                    {items.map((msg, i) => {
                      const tc = TYPE_CONFIG[msg.type];
                      const TcIcon = tc.icon;
                      const isExpanded = expandedId === msg.id;
                      return (
                        <motion.div
                          key={msg.id}
                          initial={{ opacity: 0, x: -16 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.04 }}
                          layout
                        >
                          <motion.button
                            whileHover={{ scale: 1.003 }}
                            whileTap={{ scale: 0.998 }}
                            onClick={() => handleToggleExpand(msg.id)}
                            className={`w-full text-left rounded-xl border transition-all ${
                              msg.isRead
                                ? 'border-gray-200 bg-white hover:shadow-sm'
                                : 'border-blue-200 bg-blue-50/30 hover:bg-blue-50/50'
                            } ${isExpanded ? 'shadow-md ring-1 ring-blue-100' : ''}`}
                          >
                            <div className="p-4">
                              <div className="flex items-start gap-3">
                                {/* Icon */}
                                <div
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${tc.bg}`}
                                >
                                  <TcIcon
                                    size={18}
                                    className={tc.color}
                                  />
                                </div>

                                {/* Content */}
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    {/* Category badge */}
                                    <span
                                      className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${tc.bg} ${tc.color}`}
                                    >
                                      {tc.label}
                                    </span>
                                    {/* Title */}
                                    <h4
                                      className={`text-sm truncate ${
                                        msg.isRead
                                          ? 'text-gray-700'
                                          : 'font-semibold text-gray-900'
                                      }`}
                                    >
                                      {msg.title}
                                    </h4>
                                    {/* Unread dot */}
                                    {!msg.isRead && (
                                      <motion.span
                                        initial={{ scale: 0 }}
                                        animate={{ scale: 1 }}
                                        className="w-2 h-2 rounded-full bg-[#3B82F6] shrink-0"
                                      />
                                    )}
                                  </div>
                                  {/* Preview or expanded content */}
                                  <AnimatePresence initial={false}>
                                    {isExpanded ? (
                                      <motion.div
                                        key="expanded"
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{
                                          height: 'auto',
                                          opacity: 1,
                                        }}
                                        exit={{ height: 0, opacity: 0 }}
                                        className="overflow-hidden"
                                      >
                                        <p className="text-sm text-gray-600 leading-relaxed mt-2 pb-1">
                                          {msg.preview}
                                        </p>
                                        <div className="flex items-center gap-2 mt-2 pt-2 border-t border-gray-100">
                                          <Clock
                                            size={11}
                                            className="text-gray-400"
                                          />
                                          <span className="text-[11px] text-gray-400">
                                            {new Date(
                                              msg.timestamp
                                            ).toLocaleString('zh-CN')}
                                          </span>
                                        </div>
                                      </motion.div>
                                    ) : (
                                      <motion.p
                                        key="preview"
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        exit={{ opacity: 0 }}
                                        className="text-xs text-gray-500 mt-1 line-clamp-1"
                                      >
                                        {msg.preview}
                                      </motion.p>
                                    )}
                                  </AnimatePresence>
                                </div>

                                {/* Right side: Time + chevron */}
                                <div className="shrink-0 flex flex-col items-end gap-1">
                                  <span
                                    className={`text-xs ${
                                      msg.isRead
                                        ? 'text-gray-400'
                                        : 'text-[#3B82F6] font-medium'
                                    }`}
                                  >
                                    {msg.time}
                                  </span>
                                  <motion.span
                                    animate={{
                                      rotate: isExpanded ? 180 : 0,
                                    }}
                                    transition={{ duration: 0.15 }}
                                  >
                                    <ChevronDown
                                      size={14}
                                      className="text-gray-300"
                                    />
                                  </motion.span>
                                </div>
                              </div>
                            </div>
                          </motion.button>
                        </motion.div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
