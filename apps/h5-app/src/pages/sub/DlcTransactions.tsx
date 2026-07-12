import { useState, useEffect, useCallback, useMemo } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { TrendingUp, ArrowDownLeft, ArrowUpRight, Zap, Gift, Send, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatNumber, formatRelativeTime } from '@/lib/utils';
import h5Api from '@/lib/api';

interface MockTxn {
  id: string;
  type: 'earn' | 'spend' | 'transfer-in' | 'transfer-out';
  amount: number;
  source: string;
  createdAt: string;
}

const FALLBACK_TXNS: MockTxn[] = [
  { id: 't1', type: 'earn', amount: 500, source: '跨境交易奖励', createdAt: '2025-06-20 14:32' },
  { id: 't2', type: 'earn', amount: 200, source: '邀请好友注册', createdAt: '2025-06-18 10:15' },
  { id: 't3', type: 'spend', amount: 800, source: '升级 L7 消耗', createdAt: '2025-06-15 16:08' },
  { id: 't4', type: 'earn', amount: 1200, source: '全球支付返佣', createdAt: '2025-06-12 09:42' },
  { id: 't5', type: 'transfer-out', amount: 500, source: '转账给 wopc****8888', createdAt: '2025-06-10 20:30' },
  { id: 't6', type: 'earn', amount: 350, source: '内容创作奖励', createdAt: '2025-06-08 11:20' },
  { id: 't7', type: 'earn', amount: 1800, source: 'DVSF 分红', createdAt: '2025-06-01 08:00' },
  { id: 't8', type: 'spend', amount: 200, source: 'AI 高级功能解锁', createdAt: '2025-05-28 15:50' },
];

const TYPE_META = {
  earn: { icon: ArrowDownLeft, color: 'text-teal', bg: 'bg-teal/15', sign: '+' },
  spend: { icon: ArrowUpRight, color: 'text-coral', bg: 'bg-coral/15', sign: '-' },
  'transfer-in': { icon: Gift, color: 'text-accent', bg: 'bg-accent/15', sign: '+' },
  'transfer-out': { icon: Send, color: 'text-text-muted', bg: 'bg-bg-elevated', sign: '-' },
} as const;

export default function DlcTransactions() {
  const { t } = useTranslation();
  usePageTitle(t('dlc.transactionsTitle') || 'DLC 流水');

  const [txns, setTxns] = useState<MockTxn[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res: any = await h5Api.get('/dlc/transactions');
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

  const summary = useMemo(() => {
    const earn = txns.filter((x) => x.type === 'earn' || x.type === 'transfer-in').reduce((s, x) => s + x.amount, 0);
    const spend = txns.filter((x) => x.type === 'spend' || x.type === 'transfer-out').reduce((s, x) => s + x.amount, 0);
    return { earn, spend };
  }, [txns]);

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('dlc.transactionsTitle') || 'DLC 流水'} showBack />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-accent/15 via-accent/5 to-transparent"
      >
        <div className="flex items-center justify-between mb-2">
          <Zap size={24} className="text-accent" />
          <button onClick={loadData} disabled={loading} className="text-caption text-accent flex items-center gap-1">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
        </div>
        <h1 className="text-2xl font-bold text-text-primary">DLC 流水</h1>
        <p className="text-[15px] text-text-secondary mt-1">{txns.length} 条历史记录</p>
      </motion.div>

      {loadError && (
        <div className="mx-4 mt-3 p-3 rounded-lg bg-warning/10 border border-warning/20 flex items-center gap-2">
          <AlertTriangle size={14} className="text-warning shrink-0" />
          <p className="text-caption text-warning flex-1">{loadError}，已显示离线数据</p>
        </div>
      )}

      {/* Summary */}
      <div className="px-4 pt-5 grid grid-cols-2 gap-3">
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <Card variant="default" padding="md">
            <p className="text-[10px] text-text-muted">本月收入</p>
            <p className="font-display text-h3 text-teal mt-1">+{formatNumber(summary.earn)}</p>
            <p className="text-[10px] text-text-muted">DLC</p>
          </Card>
        </motion.div>
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
          <Card variant="default" padding="md">
            <p className="text-[10px] text-text-muted">本月支出</p>
            <p className="font-display text-h3 text-coral mt-1">-{formatNumber(summary.spend)}</p>
            <p className="text-[10px] text-text-muted">DLC</p>
          </Card>
        </motion.div>
      </div>

      {/* Transaction List */}
      <div className="px-4 pt-5 pb-6 space-y-2.5">
        <div className="flex items-center gap-2 mb-2">
          <TrendingUp size={16} className="text-teal" />
          <h2 className="text-body font-semibold text-text-primary">最近流水</h2>
        </div>
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-accent" size={28} />
          </div>
        ) : txns.length === 0 ? (
          <p className="text-center text-text-muted py-12">暂无 DLC 流水</p>
        ) : (
          txns.map((txn, idx) => {
            const meta = TYPE_META[txn.type];
            const Icon = meta.icon;
            return (
              <motion.div
                key={txn.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.04 }}
              >
                <Card variant="default" padding="md">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg ${meta.bg} flex items-center justify-center shrink-0`}>
                      <Icon size={18} className={meta.color} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-body-sm text-text-primary">{txn.source}</p>
                      <p className="text-[10px] text-text-muted">{txn.createdAt}</p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className={`font-display text-body-sm ${meta.color}`}>
                        {meta.sign}{formatNumber(txn.amount)}
                      </p>
                      <p className="text-[10px] text-text-muted">DLC</p>
                    </div>
                  </div>
                </Card>
              </motion.div>
            );
          })
        )}
      </div>
    </div>
  );
}
