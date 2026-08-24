import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  DollarSign,
  Clock,
  Receipt,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Calendar,
  TrendingUp,
  Info,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Banknote,
  PiggyBank,
  Gift,
} from 'lucide-react';

/* ─── API stub ─── */
const api = {
  dvsf: {
    summary: () =>
      Promise.resolve({
        totalDividend: 2340.5,
        pendingAmount: 450.0,
        dividendCount: 12,
        nextPayoutDate: '2026-07-01',
      }),
    pendingList: () => Promise.resolve(null),
    history: () => Promise.resolve(null),
  },
};

interface PendingPayout {
  id: string;
  expectedDate: string;
  amount: number;
  status: 'pending_confirmation' | 'confirmed' | 'processing';
  source: string;
}

interface DividendRecord {
  id: string;
  date: string;
  amount: number;
  type: 'quarterly' | 'monthly' | 'special';
  status: 'credited' | 'pending';
  note: string;
}

const MOCK_PENDING: PendingPayout[] = [
  {
    id: 'pp1',
    expectedDate: '2026-07-01',
    amount: 250.0,
    status: 'pending_confirmation',
    source: 'Q2 季度分红 — 平台交易手续费分成',
  },
  {
    id: 'pp2',
    expectedDate: '2026-07-05',
    amount: 120.0,
    status: 'confirmed',
    source: '6 月度分红 — DLC 等级加权分配',
  },
  {
    id: 'pp3',
    expectedDate: '2026-07-10',
    amount: 80.0,
    status: 'processing',
    source: '特殊分红 — 新用户推荐奖励池',
  },
];

const MOCK_HISTORY: DividendRecord[] = [
  {
    id: 'dh1',
    date: '2026-06-01',
    amount: 310.0,
    type: 'quarterly',
    status: 'credited',
    note: 'Q1 季度分红，DLC Lv.3 权重加成',
  },
  {
    id: 'dh2',
    date: '2026-05-28',
    amount: 185.0,
    type: 'monthly',
    status: 'credited',
    note: '5 月度分红',
  },
  {
    id: 'dh3',
    date: '2026-04-30',
    amount: 220.0,
    type: 'quarterly',
    status: 'credited',
    note: 'Q4 季度分红',
  },
  {
    id: 'dh4',
    date: '2026-03-31',
    amount: 160.0,
    type: 'monthly',
    status: 'credited',
    note: '3 月度分红',
  },
  {
    id: 'dh5',
    date: '2026-02-28',
    amount: 195.0,
    type: 'monthly',
    status: 'credited',
    note: '2 月度分红',
  },
  {
    id: 'dh6',
    date: '2026-02-15',
    amount: 500.0,
    type: 'special',
    status: 'credited',
    note: '春节特别分红 — 平台盈利分享',
  },
  {
    id: 'dh7',
    date: '2026-01-31',
    amount: 170.0,
    type: 'monthly',
    status: 'credited',
    note: '1 月度分红',
  },
  {
    id: 'dh8',
    date: '2025-12-31',
    amount: 290.0,
    type: 'quarterly',
    status: 'credited',
    note: 'Q4 季度分红',
  },
  {
    id: 'dh9',
    date: '2025-11-30',
    amount: 155.0,
    type: 'monthly',
    status: 'credited',
    note: '11 月度分红',
  },
  {
    id: 'dh10',
    date: '2025-10-31',
    amount: 140.0,
    type: 'monthly',
    status: 'credited',
    note: '10 月度分红',
  },
  {
    id: 'dh11',
    date: '2025-09-30',
    amount: 130.0,
    type: 'monthly',
    status: 'credited',
    note: '9 月度分红',
  },
  {
    id: 'dh12',
    date: '2025-08-31',
    amount: -115.0,
    type: 'special',
    status: 'credited',
    note: '调整扣减 — 系统核算修正',
  },
];

const STATUS_MAP: Record<
  string,
  { label: string; color: string; bg: string; dotClass: string }
> = {
  pending_confirmation: {
    label: '待确认',
    color: 'text-amber-700',
    bg: 'bg-amber-50',
    dotClass: 'bg-amber-400',
  },
  confirmed: {
    label: '已确认',
    color: 'text-blue-700',
    bg: 'bg-blue-50',
    dotClass: 'bg-blue-400',
  },
  processing: {
    label: '处理中',
    color: 'text-purple-700',
    bg: 'bg-purple-50',
    dotClass: 'bg-purple-400',
  },
  credited: {
    label: '已到账',
    color: 'text-emerald-700',
    bg: 'bg-emerald-50',
    dotClass: 'bg-emerald-400',
  },
};

const TYPE_LABELS: Record<string, string> = {
  quarterly: '季度',
  monthly: '月度',
  special: '特殊',
};

function CountdownTimer({ targetDate }: { targetDate: string }) {
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0 });

  useEffect(() => {
    const update = () => {
      const now = new Date().getTime();
      const target = new Date(targetDate).getTime();
      const diff = target - now;
      if (diff <= 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0 });
        return;
      }
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
        minutes: Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)),
      });
    };
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, [targetDate]);

  return (
    <div className="flex items-center gap-3">
      {[
        { value: timeLeft.days, unit: '天' },
        { value: timeLeft.hours, unit: '时' },
        { value: timeLeft.minutes, unit: '分' },
      ].map((item) => (
        <div key={item.unit} className="text-center">
          <div className="w-12 h-12 rounded-lg bg-white border border-gray-200 flex items-center justify-center">
            <span className="text-lg font-bold text-gray-900">
              {String(item.value).padStart(2, '0')}
            </span>
          </div>
          <span className="text-[10px] text-gray-400 mt-1 block">{item.unit}</span>
        </div>
      ))}
    </div>
  );
}

export default function DvsfDividend() {
  const [summary, setSummary] = useState<{
    totalDividend: number;
    pendingAmount: number;
    dividendCount: number;
    nextPayoutDate: string;
  } | null>(null);
  const [pendingList, setPendingList] = useState<PendingPayout[] | null>(null);
  const [history, setHistory] = useState<DividendRecord[] | null>(null);
  const [historyPage, setHistoryPage] = useState(1);
  const [sortAsc, setSortAsc] = useState(false);
  const pageSize = 6;

  useEffect(() => {
    api.dvsf.summary().then(setSummary);
    api.dvsf.pendingList().then((data) => {
      if (Array.isArray(data)) setPendingList(data);
    });
    api.dvsf.history().then((data) => {
      if (Array.isArray(data)) setHistory(data);
    });
  }, []);

  const total = summary?.totalDividend ?? 2340.5;
  const pending = summary?.pendingAmount ?? 450.0;
  const count = summary?.dividendCount ?? 12;
  const nextPayout = summary?.nextPayoutDate ?? '2026-07-01';
  const pendingData = pendingList ?? MOCK_PENDING;
  const historyData = history ?? MOCK_HISTORY;

  const sortedHistory = [...historyData].sort((a, b) => {
    const cmp = new Date(a.date).getTime() - new Date(b.date).getTime();
    return sortAsc ? cmp : -cmp;
  });

  const paginatedHistory = sortedHistory.slice(
    (historyPage - 1) * pageSize,
    historyPage * pageSize
  );
  const totalPages = Math.ceil(sortedHistory.length / pageSize);

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-50 to-teal-50/60 border-b border-emerald-100">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-100 flex items-center justify-center">
              <Banknote size={22} className="text-emerald-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">DVSF 分红情况</h1>
              <p className="text-sm text-gray-500">查看您的分红收益与发放记录（只读）</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* ═══ SUMMARY CARDS ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 md:grid-cols-3 gap-4"
        >
          {([
            {
              label: '累计分红总额',
              value: `$${total.toFixed(2)}`,
              icon: DollarSign,
              color: 'text-emerald-600',
              bg: 'bg-emerald-50',
              borderColor: 'border-emerald-200/60',
              subLabel: '历史累计收益',
            },
            {
              label: '待到账金额',
              value: `$${pending.toFixed(2)}`,
              icon: Clock,
              color: 'text-amber-600',
              bg: 'bg-amber-50',
              borderColor: 'border-amber-200/60',
              subLabel: `${pendingData.length} 笔待处理`,
            },
            {
              label: '分红次数',
              value: `${count} 次`,
              icon: Receipt,
              color: 'text-blue-600',
              bg: 'bg-blue-50',
              borderColor: 'border-blue-200/60',
              subLabel: '自加入以来',
            },
          ]).map((card, i) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 * i }}
              className={`rounded-2xl border ${card.borderColor} ${card.bg} p-6`}
            >
              <div className="flex items-center gap-2 mb-3">
                <card.icon size={18} className={card.color} />
                <span className="text-sm text-gray-600 font-medium">
                  {card.label}
                </span>
              </div>
              <p className={`text-3xl font-black ${card.color}`}>{card.value}</p>
              <p className="text-xs text-gray-400 mt-1">{card.subLabel}</p>
            </motion.div>
          ))}
        </motion.div>

        {/* ═══ NEXT PAYOUT COUNTDOWN ═══ */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="rounded-2xl border border-gray-200 bg-gradient-to-r from-blue-50 to-indigo-50/40 p-6"
        >
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center">
                <Calendar size={20} className="text-[#3B82F6]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  下次发放倒计时
                </h3>
                <p className="text-sm text-gray-500">
                  预计到账日期：{nextPayout}
                </p>
              </div>
            </div>
            <CountdownTimer targetDate={nextPayout} />
          </div>
        </motion.div>

        {/* ═══ PENDING PAYOUTS LIST ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <Clock size={18} className="text-amber-500" />
            <h2 className="text-lg font-bold text-gray-900">待到账款项</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-50 text-amber-600 font-medium">
              {pendingData.length} 笔
            </span>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-3 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <div className="col-span-3">预计到账日期</div>
              <div className="col-span-2">金额</div>
              <div className="col-span-2">状态</div>
              <div className="col-span-5">来源说明</div>
            </div>

            {pendingData.map((payout, i) => {
              const st = STATUS_MAP[payout.status];
              const isSoon =
                new Date(payout.expectedDate).getTime() -
                  new Date().getTime() <
                7 * 24 * 60 * 60 * 1000;
              return (
                <motion.div
                  key={payout.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.05 * i }}
                  className={`grid grid-cols-12 gap-3 px-5 py-4 items-center border-b border-gray-50 last:border-0 ${
                    isSoon ? 'bg-amber-50/30' : 'hover:bg-gray-50/50'
                  } transition-colors`}
                >
                  <div className="col-span-3 flex items-center gap-2">
                    {isSoon && (
                      <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0 animate-pulse" />
                    )}
                    <span className="text-sm text-gray-900 font-medium">
                      {payout.expectedDate}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className="text-sm font-bold text-gray-900">
                      ${payout.amount.toFixed(2)}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span
                      className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${st.bg} ${st.color}`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${st.dotClass}`}
                      />
                      {st.label}
                    </span>
                  </div>
                  <div className="col-span-5 text-sm text-gray-500 truncate">
                    {payout.source}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.section>

        {/* ═══ DIVIDEND HISTORY ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
        >
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Receipt size={18} className="text-blue-500" />
              <h2 className="text-lg font-bold text-gray-900">分红历史</h2>
              <span className="text-xs text-gray-400">
                共 {historyData.length} 条记录
              </span>
            </div>
            <button
              onClick={() => setSortAsc(!sortAsc)}
              className="flex items-center gap-1 text-xs text-gray-500 hover:text-[#3B82F6] transition-colors"
            >
              {sortAsc ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              按日期排序
            </button>
          </div>

          <div className="rounded-2xl border border-gray-200 bg-white overflow-hidden">
            {/* Table Header */}
            <div className="grid grid-cols-12 gap-3 px-5 py-3 bg-gray-50 border-b border-gray-100 text-xs font-semibold text-gray-500 uppercase tracking-wider">
              <div className="col-span-2">日期</div>
              <div className="col-span-2">金额</div>
              <div className="col-span-2">类型</div>
              <div className="col-span-2">状态</div>
              <div className="col-span-4">备注</div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={`${historyPage}-${sortAsc}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                {paginatedHistory.map((record, i) => {
                  const st = STATUS_MAP[record.status];
                  return (
                    <div
                      key={record.id}
                      className="grid grid-cols-12 gap-3 px-5 py-4 items-center border-b border-gray-50 last:border-0 hover:bg-gray-50/50 transition-colors"
                    >
                      <div className="col-span-2 text-sm text-gray-900 font-medium">
                        {record.date}
                      </div>
                      <div className="col-span-2">
                        <span
                          className={`text-sm font-bold ${
                            record.amount >= 0
                              ? 'text-emerald-600'
                              : 'text-red-500'
                          }`}
                        >
                          {record.amount >= 0 ? '+' : ''}${record.amount.toFixed(2)}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 font-medium">
                          {TYPE_LABELS[record.type]}
                        </span>
                      </div>
                      <div className="col-span-2">
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${st.bg} ${st.color}`}
                        >
                          <CheckCircle2 size={12} />
                          {st.label}
                        </span>
                      </div>
                      <div className="col-span-4 text-sm text-gray-500 truncate">
                        {record.note}
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-2 mt-4">
              <button
                onClick={() => setHistoryPage(Math.max(1, historyPage - 1))}
                disabled={historyPage === 1}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >
                上一页
              </button>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                (page) => (
                  <button
                    key={page}
                    onClick={() => setHistoryPage(page)}
                    className={`w-9 h-9 rounded-lg text-sm font-medium transition-colors ${
                      page === historyPage
                        ? 'bg-[#3B82F6] text-white'
                        : 'text-gray-600 hover:bg-gray-100'
                    }`}
                  >
                    {page}
                  </button>
                )
              )}
              <button
                onClick={() =>
                  setHistoryPage(Math.min(totalPages, historyPage + 1))
                }
                disabled={historyPage === totalPages}
                className="px-3 py-1.5 rounded-lg border border-gray-200 text-sm text-gray-600 disabled:opacity-40 hover:bg-gray-50 transition-colors"
              >
                下一页
              </button>
            </div>
          )}
        </motion.section>

        {/* ═══ INFO SECTION ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="rounded-2xl border border-gray-200 bg-gradient-to-br from-gray-50 to-white p-6"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center shrink-0 mt-0.5">
              <Info size={20} className="text-[#3B82F6]" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 mb-2">
                关于 DVSF 分红基金
              </h3>
              <div className="space-y-2 text-sm text-gray-600 leading-relaxed">
                <p>
                  <strong>DVSF（Decentralized Value Sharing Fund）</strong>{' '}
                  是平台的去中心化价值共享基金，旨在将平台运营收益按比例回馈给活跃用户。
                </p>
                <p>
                  分红计算基于您的{' '}
                  <strong>DLC 等级权重</strong>、{' '}
                  <strong>活跃度贡献</strong> 及{' '}
                  <strong>交易流水</strong> 综合评估。等级越高，分红权重越大。
                </p>
                <p>
                  发放周期包括：
                  <strong> 月度基础分红</strong>（每月末）、
                  <strong> 季度加权分红</strong>（每季末）、以及
                  <strong> 特殊事件分红</strong>（节假日或重大里程碑）。
                </p>
              </div>
            </div>
          </div>
        </motion.section>
      </div>
    </div>
  );
}
