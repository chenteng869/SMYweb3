import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShoppingCart,
  Package,
  CreditCard,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  Search,
  Filter,
  Eye,
  ChevronRight,
  Calendar,
  ArrowUpDown,
  ShoppingBag,
  RefreshCw,
  SlidersHorizontal,
  ExternalLink,
  PhoneCall,
} from 'lucide-react';

/* ─── API stub ─── */
const api = {
  order: {
    list: (_params?: Record<string, unknown>) => Promise.resolve(null),
    stats: () =>
      Promise.resolve({
        all: 42,
        pendingPayment: 3,
        processing: 8,
        completed: 28,
        afterSale: 3,
      }),
  },
};

type OrderStatus = 'pending_payment' | 'processing' | 'completed' | 'cancelled' | 'after_sale';

interface Order {
  id: string;
  orderNo: string;
  productName: string;
  productCategory: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  createdAt: string;
  paymentMethod?: string;
  quantity: number;
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; color: string; bgColor: string; textColor: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  pending_payment: {
    label: '待付款',
    color: 'border-amber-300',
    bgColor: 'bg-amber-50',
    textColor: 'text-amber-700',
    icon: Clock,
  },
  processing: {
    label: '处理中',
    color: 'border-blue-300',
    bgColor: 'bg-blue-50',
    textColor: 'text-blue-700',
    icon: Package,
  },
  completed: {
    label: '已完成',
    color: 'border-emerald-300',
    bgColor: 'bg-emerald-50',
    textColor: 'text-emerald-700',
    icon: CheckCircle2,
  },
  cancelled: {
    label: '已取消',
    color: 'border-gray-300',
    bgColor: 'bg-gray-50',
    textColor: 'text-gray-500',
    icon: XCircle,
  },
  after_sale: {
    label: '售后',
    color: 'border-purple-300',
    bgColor: 'bg-purple-50',
    textColor: 'text-purple-700',
    icon: AlertTriangle,
  },
};

const STAT_TABS: { key: OrderStatus | 'all'; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
  { key: 'all', label: '全部订单', icon: Package },
  { key: 'pending_payment', label: '待付款', icon: Clock },
  { key: 'processing', label: '处理中', icon: Package },
  { key: 'completed', label: '已完成', icon: CheckCircle2 },
  { key: 'after_sale', label: '售后', icon: AlertTriangle },
];

const MOCK_ORDERS: Order[] = [
  {
    id: 'o1',
    orderNo: 'ORD-202606170001',
    productName: '萨摩亚公司注册服务',
    productCategory: '公司注册',
    amount: 2999.0,
    currency: 'USD',
    status: 'pending_payment',
    createdAt: '2026-06-17 10:30',
    paymentMethod: undefined,
    quantity: 1,
  },
  {
    id: 'o2',
    orderNo: 'ORD-202606160002',
    productName: '香港汇丰银行开户',
    productCategory: '银行开户',
    amount: 1500.0,
    currency: 'USD',
    status: 'processing',
    createdAt: '2026-06-16 14:20',
    paymentMethod: '银行转账',
    quantity: 1,
  },
  {
    id: 'o3',
    orderNo: 'ORD-202606150003',
    productName: '年度合规审计套餐',
    productCategory: '合规服务',
    amount: 3600.0,
    currency: 'USD',
    status: 'completed',
    createdAt: '2026-06-15 09:00',
    paymentMethod: 'USDT',
    quantity: 1,
  },
  {
    id: 'o4',
    orderNo: 'ORD-202606140004',
    productName: '云手机设备 × 3台',
    productCategory: '云手机',
    amount: 89.97,
    currency: 'USD',
    status: 'completed',
    createdAt: '2026-06-14 16:45',
    paymentMethod: '信用卡',
    quantity: 3,
  },
  {
    id: 'o5',
    orderNo: 'ORD-202606120005',
    productName: 'AI 商业计划书生成',
    productCategory: 'AI 服务',
    amount: 199.0,
    currency: 'USD',
    status: 'after_sale',
    createdAt: '2026-06-12 11:15',
    paymentMethod: '余额支付',
    quantity: 1,
  },
  {
    id: 'o6',
    orderNo: 'ORD-202606100006',
    productName: '新加坡公司注册 + 银行账户',
    productCategory: '公司注册',
    amount: 4500.0,
    currency: 'USD',
    status: 'cancelled',
    createdAt: '2026-06-10 08:30',
    quantity: 1,
  },
];

export default function OrderCenter() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<{
    all: number;
    pendingPayment: number;
    processing: number;
    completed: number;
    afterSale: number;
  } | null>(null);
  const [activeFilter, setActiveFilter] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRange, setDateRange] = useState<{ start: string; end: string }>({
    start: '',
    end: '',
  });

  useEffect(() => {
    api.order.list().then((data) => {
      if (Array.isArray(data)) setOrders(data);
    });
    api.order.stats().then(setStats);
    // Fallback to mock data
    if (orders.length === 0) setOrders(MOCK_ORDERS);
  }, []);

  const finalStats = stats ?? {
    all: 42,
    pendingPayment: 3,
    processing: 8,
    completed: 28,
    afterSale: 3,
  };
  const orderList = orders.length > 0 ? orders : MOCK_ORDERS;

  const filteredOrders = orderList.filter((order) => {
    const matchesStatus =
      activeFilter === 'all' || order.status === activeFilter;
    const matchesSearch =
      !searchQuery ||
      order.orderNo.toLowerCase().includes(searchQuery.toLowerCase()) ||
      order.productName.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-orange-50 to-amber-50/60 border-b border-orange-100">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-orange-100 flex items-center justify-center">
              <ShoppingCart size={22} className="text-orange-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">订单中心</h1>
              <p className="text-sm text-gray-500">管理您的所有订单与交易记录</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-6">
        {/* ═══ STATS ROW ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-5 gap-3"
        >
          {STAT_TABS.map((tab, i) => {
            const count =
              tab.key === 'all'
                ? finalStats.all
                : tab.key === 'pending_payment'
                ? finalStats.pendingPayment
                : tab.key === 'processing'
                ? finalStats.processing
                : tab.key === 'completed'
                ? finalStats.completed
                : finalStats.afterSale;
            const isActive = activeFilter === tab.key;
            return (
              <motion.button
                key={tab.key}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.05 * i }}
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => setActiveFilter(tab.key)}
                className={`relative rounded-xl p-4 border text-left transition-all ${
                  isActive
                    ? 'border-[#3B82F6] bg-blue-50/60 shadow-sm'
                    : 'border-gray-200 bg-white hover:border-gray-300'
                }`}
              >
                <tab.icon
                  size={18}
                  className={
                    isActive ? 'text-[#3B82F6]' : 'text-gray-400'
                  }
                />
                <p
                  className={`text-2xl font-black mt-2 ${
                    isActive ? 'text-[#3B82F6]' : 'text-gray-900'
                  }`}
                >
                  {count}
                </p>
                <p
                  className={`text-xs mt-0.5 ${
                    isActive ? 'text-[#3B82F6]/70' : 'text-gray-500'
                  }`}
                >
                  {tab.label}
                </p>
              </motion.button>
            );
          })}
        </motion.div>

        {/* ═══ FILTER BAR ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="flex flex-wrap items-center gap-3"
        >
          {/* Search */}
          <div className="relative flex-1 min-w-[240px]">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索订单号、商品名称..."
              className="w-full h-10 pl-10 pr-4 rounded-xl border border-gray-200 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
            />
          </div>

          {/* Date Range */}
          <input
            type="date"
            value={dateRange.start}
            onChange={(e) =>
              setDateRange((prev) => ({ ...prev, start: e.target.value }))
            }
            className="h-10 px-3 rounded-xl border border-gray-200 text-sm text-gray-700 focus:outline-none focus:border-[#3B82F6] transition-colors"
          />
          <span className="text-gray-300">—</span>
          <input
            type="date"
            value={dateRange.end}
            onChange={(e) =>
              setDateRange((prev) => ({ ...prev, end: e.target.value }))
            }
            className="h-10 px-3 rounded-xl border border-gray-200 text-sm text-gray-700 focus:outline-none focus:border-[#3B82F6] transition-colors"
          />

          <button className="h-10 px-4 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 flex items-center gap-2 transition-colors">
            <SlidersHorizontal size={14} />
            更多筛选
          </button>
        </motion.div>

        {/* ═══ ORDER LIST ═══ */}
        <AnimatePresence mode="wait">
          {filteredOrders.length === 0 ? (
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
                <ShoppingBag size={40} className="text-gray-300" />
              </motion.div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                暂无订单
              </h3>
              <p className="text-sm text-gray-400 mb-6">
                您还没有相关订单，快去下单吧
              </p>
              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.97 }}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#3B82F6] text-white text-sm font-medium hover:bg-[#2563EB] transition-colors"
              >
                <ShoppingCart size={16} />
                去下单
              </motion.button>
            </motion.div>
          ) : (
            <motion.div
              key="list"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-3"
            >
              {filteredOrders.map((order, i) => {
                const sc = STATUS_CONFIG[order.status];
                const StatusIcon = sc.icon;
                return (
                  <motion.div
                    key={order.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 * i }}
                    whileHover={{ scale: 1.005 }}
                    className="rounded-2xl border border-gray-200 bg-white p-5 hover:shadow-md transition-shadow"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-center gap-4">
                      {/* Left: Order info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-2">
                          <button className="text-sm font-mono font-semibold text-[#3B82F6] hover:underline">
                            {order.orderNo}
                          </button>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-0.5 rounded-full ${sc.bgColor} ${sc.textColor}`}
                          >
                            <StatusIcon size={12} />
                            {sc.label}
                          </span>
                        </div>
                        <p className="text-sm font-medium text-gray-900 truncate">
                          {order.productName}
                        </p>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-gray-400">
                          <span className="flex items-center gap-1">
                            <Package size={12} />
                            {order.productCategory}
                          </span>
                          <span className="flex items-center gap-1">
                            <Calendar size={12} />
                            {order.createdAt}
                          </span>
                          {order.quantity > 1 && (
                            <span>×{order.quantity}</span>
                          )}
                        </div>
                      </div>

                      {/* Right: Amount + Actions */}
                      <div className="flex items-center gap-4 lg:gap-6 shrink-0">
                        <div className="text-right">
                          <p className="text-xl font-black text-gray-900">
                            {order.currency} {order.amount.toLocaleString()}
                          </p>
                          {order.paymentMethod && (
                            <p className="text-[11px] text-gray-400 mt-0.5">
                              {order.paymentMethod}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <motion.button
                            whileHover={{ scale: 1.05 }}
                            whileTap={{ scale: 0.95 }}
                            className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-700 hover:bg-gray-50 flex items-center gap-1 transition-colors"
                          >
                            <Eye size={13} />
                            详情
                          </motion.button>

                          {order.status === 'pending_payment' && (
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className="px-3 py-1.5 rounded-lg bg-[#3B82F6] text-white text-xs font-medium hover:bg-[#2563EB] flex items-center gap-1 transition-colors"
                            >
                              <CreditCard size={13} />
                              支付
                            </motion.button>
                          )}

                          {order.status === 'completed' && (
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className="px-3 py-1.5 rounded-lg border border-purple-200 text-xs font-medium text-purple-700 hover:bg-purple-50 flex items-center gap-1 transition-colors"
                            >
                              <PhoneCall size={13} />
                              申请售后
                            </motion.button>
                          )}

                          {order.status === 'after_sale' && (
                            <motion.button
                              whileHover={{ scale: 1.05 }}
                              whileTap={{ scale: 0.95 }}
                              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-medium text-gray-600 hover:bg-gray-50 flex items-center gap-1 transition-colors"
                            >
                              <ExternalLink size={13} />
                              查看进度
                            </motion.button>
                          )}
                        </div>
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
