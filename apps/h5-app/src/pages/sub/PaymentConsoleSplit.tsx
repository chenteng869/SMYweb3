import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Wallet,
  TrendingUp,
  Globe,
  ArrowDown,
  ArrowUpLeft,
  RefreshCw,
  CreditCard,
  DollarSign,
  Loader2,
  AlertCircle,
  CheckCircle,
  AlertTriangle,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import GradientButton from '@/components/shared/GradientButton';
import { usePageTitle } from '@/hooks/usePageTitle';
import { h5 } from '@/lib/api';

const FALLBACK_ACCOUNTS = [
  { id: 'a1', name: 'SPV 主账户', currency: 'USD', balance: 128600, available: 124300, frozen: 4300 },
  { id: 'a2', name: '萨摩亚 USD', currency: 'USD', balance: 58200, available: 58200, frozen: 0 },
  { id: 'a3', name: 'BVI EUR', currency: 'EUR', balance: 18900, available: 18900, frozen: 0 },
];

const FALLBACK_RATES = [
  { currency: 'CNY', rate: 7.25, change: 0.12 },
  { currency: 'HKD', rate: 7.8, change: -0.05 },
  { currency: 'EUR', rate: 0.92, change: -0.03 },
  { currency: 'GBP', rate: 0.79, change: 0.04 },
];

export default function PaymentConsoleSplit() {
  const { t } = useTranslation();
  usePageTitle(t('payment.title'));
  const [accounts, setAccounts] = useState(FALLBACK_ACCOUNTS);
  const [rates, setRates] = useState(FALLBACK_RATES);
  const [selected, setSelected] = useState(accounts[0]);
  const [showRecharge, setShowRecharge] = useState(false);
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [amount, setAmount] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [balances, rateList]: [any, any] = await Promise.all([
        h5.payment.walletBalances().catch(() => null),
        h5.payment.exchangeRates().catch(() => null),
      ]);
      if (Array.isArray(balances) && balances.length > 0) {
        const acctList = balances.map((b: any, i: number) => ({
          id: `${b.currency}-${i}`,
          name: `${b.currency} 账户`,
          currency: b.currency,
          balance: Number(b.available) + Number(b.frozen),
          available: Number(b.available),
          frozen: Number(b.frozen),
        }));
        setAccounts(acctList);
        setSelected(acctList[0]);
      }
      if (Array.isArray(rateList) && rateList.length > 0) {
        setRates(
          rateList.map((r: any) => ({
            currency: r.to ?? r.currency,
            rate: r.rate,
            change: r.change24h ?? r.change ?? 0,
          })),
        );
      }
    } catch (e: any) {
      setLoadError(e?.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const totalAvailable = accounts.reduce((s, a) => s + a.available, 0);
  const totalFrozen = accounts.reduce((s, a) => s + a.frozen, 0);

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('payment.title')} showBack />

      <div className="px-4 pt-4 pb-6 space-y-5">
        {/* Account selector */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
          <div className="flex items-center justify-between mb-2">
            <span className="text-caption text-text-muted uppercase tracking-wider">SPV 账户</span>
            <button onClick={loadData} disabled={loading} className="text-caption text-accent flex items-center gap-1">
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> 刷新
            </button>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
            {accounts.map((acc) => (
              <button
                key={acc.id}
                onClick={() => setSelected(acc)}
                className={`shrink-0 px-4 py-2.5 rounded-xl border text-left transition-all ${
                  selected.id === acc.id ? 'border-coral/40 bg-coral/10' : 'border-white/[0.08] bg-bg-card'
                }`}
              >
                <p className={`text-body-sm font-medium ${selected.id === acc.id ? 'text-coral' : 'text-text-primary'}`}>
                  {acc.name}
                </p>
                <p className="text-[10px] text-text-muted">{acc.currency}</p>
              </button>
            ))}
          </div>
        </motion.div>

        {loadError && (
          <div className="p-3 rounded-lg bg-warning/10 border border-warning/20 flex items-center gap-2">
            <AlertTriangle size={14} className="text-warning shrink-0" />
            <p className="text-caption text-warning flex-1">{loadError}，已显示离线数据</p>
          </div>
        )}

        {/* Balance cards */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="grid grid-cols-3 gap-3"
        >
          {[
            { label: '总余额', value: totalBalance, color: 'text-gradient-kpi' },
            { label: '可用', value: totalAvailable, color: 'text-teal' },
            { label: '冻结', value: totalFrozen, color: 'text-warning' },
          ].map((card) => (
            <div key={card.label} className="bg-bg-card border border-white/[0.08] rounded-xl p-3">
              <p className="text-[10px] text-text-muted">{card.label}</p>
              <p className={`font-display text-h3 mt-1 ${card.color}`}>
                ${card.value.toLocaleString('en-US', { maximumFractionDigits: 0 })}
              </p>
            </div>
          ))}
        </motion.div>

        {/* Today income hero */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="rounded-2xl p-5 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, rgba(246,166,35,0.15) 0%, rgba(0,212,170,0.08) 50%, transparent 100%)',
          }}
        >
          <div className="flex items-center gap-2 mb-1">
            <TrendingUp size={16} className="text-coral" />
            <span className="text-caption text-text-muted">今日收入</span>
          </div>
          <p className="font-display text-[32px] text-gradient-kpi leading-tight">$8,420</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-caption text-teal">+12.5%</span>
            <span className="text-caption text-text-muted">vs 昨日</span>
          </div>
        </motion.div>

        {/* Exchange rates */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-body font-semibold text-text-primary flex items-center gap-2">
              <Globe size={16} className="text-teal" /> 实时汇率
            </h2>
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            {rates.map((rate) => (
              <Card key={rate.currency} variant="default" padding="sm">
                <p className="text-[10px] text-text-muted">USD/{rate.currency}</p>
                <p className="font-display text-h3 text-text-primary mt-0.5">{rate.rate.toFixed(4)}</p>
                <p className={`text-[10px] mt-0.5 ${rate.change >= 0 ? 'text-teal' : 'text-danger'}`}>
                  {rate.change >= 0 ? '+' : ''}{rate.change}%
                </p>
              </Card>
            ))}
          </div>
        </motion.div>

        {/* Quick actions */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="flex gap-3">
          <button onClick={() => setShowRecharge(true)} className="flex-1 flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-card border border-white/[0.08]">
            <div className="w-10 h-10 rounded-full bg-teal/15 flex items-center justify-center">
              <ArrowDown size={18} className="text-teal" />
            </div>
            <span className="text-caption text-text-secondary">充值</span>
          </button>
          <button onClick={() => setShowWithdraw(true)} className="flex-1 flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-card border border-white/[0.08]">
            <div className="w-10 h-10 rounded-full bg-coral/15 flex items-center justify-center">
              <ArrowUpLeft size={18} className="text-coral" />
            </div>
            <span className="text-caption text-text-secondary">提现</span>
          </button>
          <button className="flex-1 flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-card border border-white/[0.08]">
            <div className="w-10 h-10 rounded-full bg-accent/15 flex items-center justify-center">
              <RefreshCw size={18} className="text-accent" />
            </div>
            <span className="text-caption text-text-secondary">转账</span>
          </button>
        </motion.div>

        {/* Recharge modal */}
        <AnimatePresence>
          {showRecharge && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <Card variant="featured" padding="lg" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-body font-semibold text-text-primary">充值</h3>
                  <button onClick={() => setShowRecharge(false)} className="text-text-muted text-caption">取消</button>
                </div>
                <div>
                  <label className="text-caption text-text-muted mb-1 block">充值金额</label>
                  <div className="relative">
                    <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00"
                      className="w-full h-12 pl-9 pr-4 rounded-xl bg-bg-input border border-white/[0.1] text-text-primary font-display text-h3 focus:outline-none focus:border-coral/40" />
                  </div>
                </div>
                <GradientButton onClick={() => setShowRecharge(false)} disabled={!amount} className="w-full">
                  确认充值
                </GradientButton>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Withdraw modal */}
        <AnimatePresence>
          {showWithdraw && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <Card variant="featured" padding="lg" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-body font-semibold text-text-primary">提现</h3>
                  <button onClick={() => setShowWithdraw(false)} className="text-text-muted text-caption">取消</button>
                </div>
                <div>
                  <label className="text-caption text-text-muted mb-1 block">提现金额</label>
                  <div className="relative">
                    <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00"
                      className="w-full h-12 pl-9 pr-4 rounded-xl bg-bg-input border border-white/[0.1] text-text-primary font-display text-h3 focus:outline-none focus:border-coral/40" />
                  </div>
                  <p className="text-[10px] text-text-muted mt-1">
                    可用: ${(selected?.available ?? 0).toLocaleString()}
                  </p>
                </div>
                <GradientButton onClick={() => setShowWithdraw(false)} disabled={!amount} className="w-full">
                  申请提现
                </GradientButton>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
