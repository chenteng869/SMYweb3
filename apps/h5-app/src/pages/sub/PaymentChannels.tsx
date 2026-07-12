import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { CreditCard, ToggleLeft, ToggleRight, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import StatusBadge from '@/components/shared/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import h5Api from '@/lib/api';

interface MockChannel {
  id: number;
  name: string;
  type: 'card' | 'wallet' | 'crypto' | 'bank';
  currencies: string[];
  feeRate: number;
  isActive: boolean;
}

const FALLBACK_CHANNELS: MockChannel[] = [
  { id: 1, name: 'Stripe', type: 'card', currencies: ['USD', 'EUR', 'GBP'], feeRate: 0.029, isActive: true },
  { id: 2, name: 'PayPal', type: 'wallet', currencies: ['USD', 'EUR'], feeRate: 0.034, isActive: true },
  { id: 3, name: 'Alipay Intl', type: 'wallet', currencies: ['CNY', 'USD'], feeRate: 0.022, isActive: true },
  { id: 4, name: 'WeChat Pay Intl', type: 'wallet', currencies: ['CNY'], feeRate: 0.020, isActive: false },
  { id: 5, name: 'USDT-TRC20', type: 'crypto', currencies: ['USDT'], feeRate: 0.001, isActive: true },
  { id: 6, name: 'BTC', type: 'crypto', currencies: ['BTC'], feeRate: 0.0005, isActive: false },
  { id: 7, name: 'Bank Wire (SWIFT)', type: 'bank', currencies: ['USD', 'EUR', 'HKD'], feeRate: 0.005, isActive: true },
  { id: 8, name: 'Wise', type: 'bank', currencies: ['USD', 'EUR', 'GBP', 'AUD'], feeRate: 0.007, isActive: true },
];

const TYPE_LABEL = {
  card: '银行卡',
  wallet: '电子钱包',
  crypto: '加密货币',
  bank: '银行转账',
} as const;

export default function PaymentChannels() {
  const { t } = useTranslation();
  usePageTitle('支付渠道');
  const [channels, setChannels] = useState<MockChannel[]>(FALLBACK_CHANNELS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res: any = await h5Api.get('/payments/channels');
      const raw = Array.isArray(res) ? res : (res?.data || res?.items || []);
      if (Array.isArray(raw) && raw.length > 0) {
        setChannels(raw as MockChannel[]);
      } else {
        setChannels(FALLBACK_CHANNELS);
      }
    } catch (e: any) {
      setLoadError(e?.message || '加载失败');
      setChannels(FALLBACK_CHANNELS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const toggle = (id: number) =>
    setChannels((prev) => prev.map((c) => (c.id === id ? { ...c, isActive: !c.isActive } : c)));

  const activeCount = channels.filter((c) => c.isActive).length;

  return (
    <div className="min-h-screen pb-8">
      <TopBar title="支付渠道" showBack />

      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-coral/15 via-coral/5 to-transparent"
      >
        <div className="flex items-center justify-between mb-2">
          <CreditCard size={24} className="text-coral" />
          <button onClick={loadData} disabled={loading} className="text-caption text-accent flex items-center gap-1">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
        </div>
        <h1 className="text-2xl font-bold text-text-primary">支付渠道</h1>
        <p className="text-[15px] text-text-secondary mt-1">
          {activeCount} / {channels.length} 渠道已启用
        </p>
      </motion.div>

      {loadError && (
        <div className="mx-4 mt-3 p-3 rounded-lg bg-warning/10 border border-warning/20 flex items-center gap-2">
          <AlertTriangle size={14} className="text-warning shrink-0" />
          <p className="text-caption text-warning flex-1">{loadError}，已显示离线数据</p>
        </div>
      )}

      <div className="px-4 pt-5 pb-6 space-y-2.5">
        {loading ? (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-coral" size={28} />
          </div>
        ) : (
          channels.map((ch, i) => (
            <motion.div
              key={ch.id}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.04 }}
            >
              <Card variant="default" padding="md">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-bg-elevated flex items-center justify-center shrink-0">
                    <CreditCard size={18} className="text-coral" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-body-sm font-medium text-text-primary">{ch.name}</h3>
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-muted">
                        {TYPE_LABEL[ch.type]}
                      </span>
                    </div>
                    <p className="text-[10px] text-text-muted mt-0.5">
                      {ch.currencies.join(', ')} · 费率 {(ch.feeRate * 100).toFixed(2)}%
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={ch.isActive ? 'success' : 'default'} size="sm">
                      {ch.isActive ? '已启用' : '已停用'}
                    </StatusBadge>
                    <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggle(ch.id)}>
                      {ch.isActive
                        ? <ToggleRight size={28} className="text-teal" />
                        : <ToggleLeft size={28} className="text-text-muted" />}
                    </motion.button>
                  </div>
                </div>
              </Card>
            </motion.div>
          ))
        )}
      </div>
    </div>
  );
}
