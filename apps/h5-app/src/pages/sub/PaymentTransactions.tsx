import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  TrendingUp,
  Search,
  ArrowDown,
  ArrowUpLeft,
  Wallet,
  Loader2,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import StatusBadge from '@/components/shared/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatCurrency } from '@/lib/utils';
import h5Api from '@/lib/api';

interface MockTxn {
  id: string;
  description: string;
  amount: number;
  currency: string;
  type: 'incoming' | 'outgoing';
  status: 'completed' | 'pending' | 'processing';
  channelName: string;
  counterparty: string;
  createdAt: string;
}

const FALLBACK_TXNS: MockTxn[] = [
  { id: 'tx1', description: 'Stripe 收款', amount: 1280, currency: 'USD', type: 'incoming', status: 'completed', channelName: 'Stripe', counterparty: 'wopc****8888', createdAt: '2025-06-22 14:32' },
  { id: 'tx2', description: 'Alipay 收款', amount: 4580, currency: 'CNY', type: 'incoming', status: 'completed', channelName: 'Alipay', counterparty: 'user****1234', createdAt: '2025-06-22 11:20' },
  { id: 'tx3', description: 'USDT 提现', amount: 500, currency: 'USDT', type: 'outgoing', status: 'pending', channelName: 'USDT-TRC20', counterparty: 'TLa2f****Xyz3', createdAt: '2025-06-22 09:15' },
  { id: 'tx4', description: 'Stripe 收款', amount: 3200, currency: 'USD', type: 'incoming', status: 'completed', channelName: 'Stripe', counterparty: 'cust****5678', createdAt: '2025-06-21 18:45' },
  { id: 'tx5', description: 'PayPal 退款', amount: 89, currency: 'USD', type: 'outgoing', status: 'completed', channelName: 'PayPal', counterparty: 'cust****9012', createdAt: '2025-06-21 16:30' },
  { id: 'tx6', description: 'Wise 转账', amount: 1500, currency: 'EUR', type: 'outgoing', status: 'processing', channelName: 'Wise', counterparty: 'supplier****3456', createdAt: '2025-06-21 10:08' },
  { id: 'tx7', description: 'Stripe 收款', amount: 245, currency: 'USD', type: 'incoming', status: 'completed', channelName: 'Stripe', counterparty: 'guest****7890', createdAt: '2025-06-20 22:14' },
  { id: 'tx8', description: '银行电汇', amount: 8000, currency: 'USD', type: 'outgoing', status: 'completed', channelName: 'Bank Wire', counterparty: 'vendor****2345', createdAt: '2025-06-20 14:00' },
  { id: 'tx9', description: 'Stripe 收款', amount: 1780, currency: 'USD', type: 'incoming', status: 'completed', channelName: 'Stripe', counterparty: 'wopc****8888', createdAt: '2025-06-19 19:22' },
  { id: 'tx10', description: 'USDT 提现', amount: 1200, currency: 'USDT', type: 'outgoing', status: 'completed', channelName: 'USDT-TRC20', counterparty: 'TLa2f****Xyz3', createdAt: '2025-06-19 11:30' },
];

const STATUS_INFO = {
  completed: { label: '已完成', tone: 'success' as const },
  pending: { label: '处理中', tone: 'warning' as const },
  processing: { label: '审核中', tone: 'accent' as const },
};

export default function PaymentTransactions() {
  const { t } = useTranslation();
  usePageTitle('交易明细');
  const [search, setSearch] = useState('');

  const [txns, setTxns] = useState<MockTxn[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res: any = await h5Api.get('/payments/transactions');
      const raw = Array.isArray(res) ? res : (res?.data || res?.items || []);
      if (Array.isArray(raw) && raw.length > 0) {
        setTxns(raw as MockTxn[]);
      } else {
        setTxns(FALLBACK_TXNS);
      }
    } catch (e: any) {
      setLoadError(e?.message || '加载失败');
      setTxns(FALLBACK_TXNS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return txns.filter(
      (txn) =>
        txn.counterparty.toLowerCase().includes(q) ||
        txn.description.toLowerCase().includes(q) ||
        txn.channelName.toLowerCase().includes(q),
    );
  }, [search, txns]);

  return (
    <div className="min-h-screen pb-8">
      <TopBar title="交易明细" showBack />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-teal/15 via-teal/5 to-transparent"
      >
        <div className="flex items-center justify-between mb-2">
          <TrendingUp size={24} className="text-teal" />
          <button onClick={loadData} disabled={loading} className="text-caption text-accent flex items-center gap-1">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
        </div>
        <h1 className="text-2xl font-bold text-text-primary">交易明细</h1>
        <p className="text-[15px] text-text-secondary mt-1">{txns.length} 条历史记录</p>
      </motion.div>

      {loadError && (
        <div className="mx-4 mt-3 p-3 rounded-lg bg-warning/10 border border-warning/20 flex items-center gap-2">
          <AlertTriangle size={14} className="text-warning shrink-0" />
          <p className="text-caption text-warning flex-1">{loadError}，已显示离线数据</p>
        </div>
      )}

      <div className="px-4 pt-5 pb-6 space-y-2.5">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="搜索对手方 / 渠道 / 描述"
            className="w-full h-10 pl-9 pr-4 rounded-xl bg-bg-card border border-white/[0.08] text-body-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-coral/40"
          />
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-teal" size={28} />
          </div>
        ) : filtered.length > 0 ? (
          filtered.map((txn, idx) => (
            <motion.div
              key={txn.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.03 }}
            >
              <Card variant="default" padding="sm">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                      txn.type === 'incoming' ? 'bg-teal/15' : 'bg-coral/15'
                    }`}>
                      {txn.type === 'incoming'
                        ? <ArrowDown size={14} className="text-teal" />
                        : <ArrowUpLeft size={14} className="text-coral" />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-body-sm text-text-primary truncate">{txn.counterparty}</p>
                      <p className="text-[10px] text-text-muted">{txn.channelName} · {txn.description}</p>
                    </div>
                  </div>
                  <div className="text-right shrink-0 ml-2">
                    <p className={`font-display text-body-sm ${txn.type === 'incoming' ? 'text-teal' : 'text-text-primary'}`}>
                      {txn.type === 'incoming' ? '+' : '-'}{formatCurrency(txn.amount, txn.currency)}
                    </p>
                    <StatusBadge status={STATUS_INFO[txn.status].tone} size="sm">
                      {STATUS_INFO[txn.status].label}
                    </StatusBadge>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))
        ) : (
          <div className="bg-bg-card rounded-xl p-6 flex flex-col items-center gap-2">
            <Wallet size={32} className="text-text-muted/30" />
            <p className="text-body-sm text-text-muted">暂无匹配交易</p>
          </div>
        )}
      </div>
    </div>
  );
}
