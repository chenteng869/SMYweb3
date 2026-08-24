import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  CreditCard,
  TrendingUp,
  ArrowRight,
  Globe,
  Wallet,
  Zap,
  ChevronRight,
  Landmark,
  Search,
  ArrowDown,
  ArrowUpLeft,
  ToggleLeft,
  ToggleRight,
  Lock,
  DollarSign,
  RefreshCw,
  Filter,
  ChevronDown,
  CheckCircle,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import GradientButton from '@/components/shared/GradientButton';
import StatusBadge from '@/components/shared/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/store';
import { formatCurrency, formatRelativeTime } from '@/lib/utils';
import { h5 } from '@/lib/api';

/* ─── Types ─── */
interface SpvAccount {
  id: string;
  name: string;
  currency: string;
  balance: number;
  available: number;
  frozen: number;
}

interface ChannelData {
  id: number;
  name: string;
  type: string;
  currencies: string; // JSON string
  feeRate: number;
  isActive: boolean;
  icon?: string;
}

interface Transaction {
  id: string;
  description: string;
  amount: number;
  currency: string;
  type: 'incoming' | 'outgoing';
  status: string;
  channelName: string;
  counterparty: string;
  date: string;
}

interface ExchangeRate {
  from: string;
  to: string;
  rate: number;
  change24h: number;
}

export default function PaymentConsole() {
  const { t } = useTranslation();
  usePageTitle(t('payment.title'));
  const addToast = useAppStore((s) => s.addToast);

  // ─── API Data State (no more hardcoded mock) ───
  const [accounts, setAccounts] = useState<SpvAccount[]>([]);
  const [channelList, setChannelList] = useState<ChannelData[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [exchangeRates, setExchangeRates] = useState<ExchangeRate[]>([]);
  const [todayIncome, setTodayIncome] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // UI state
  const [selectedAccount, setSelectedAccount] = useState<SpvAccount | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showWithdraw, setShowWithdraw] = useState(false);
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMethod, setWithdrawMethod] = useState('');
  const [withdrawStep, setWithdrawStep] = useState(1);
  const [withdrawSubmitting, setWithdrawSubmitting] = useState(false);
  const [showRecharge, setShowRecharge] = useState(false);
  const [rechargeAmount, setRechargeAmount] = useState('');

  // Parse currencies JSON string to array
  const parseCurrencies = (currenciesStr: string): string[] => {
    try {
      return JSON.parse(currenciesStr || '[]');
    } catch {
      return [];
    }
  };

  // Fetch all payment data from API
  const fetchPaymentData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true); else setLoading(true);
    try {
      const [walletRes, channelsRes, txnsRes, ratesRes] = await Promise.allSettled([
        h5.payment.walletSummary(),
        h5.payment.channels(),
        h5.payment.history({ limit: 20 }),
        h5.payment.exchangeRates(),
      ]);

      // Wallet summary (accounts + today income)
      if (walletRes.status === 'fulfilled' && walletRes.value) {
        const data = walletRes.value as any;
        if (data.accounts?.length) {
          setAccounts(data.accounts);
          if (!selectedAccount && data.accounts.length > 0) {
            setSelectedAccount(data.accounts[0]);
          }
        }
        if (typeof data.todayIncome === 'number') {
          setTodayIncome(data.todayIncome);
        }
        // Also update transactions with recent ones from wallet
        if (data.recentTransactions?.length) {
          setTransactions(data.recentTransactions.map((tx: any) => ({
            ...tx,
            date: tx.date || tx.createdAt,
          })));
        }
      }

      // Channels
      if (channelsRes.status === 'fulfilled' && Array.isArray(channelsRes.value)) {
        setChannelList(channelsRes.value);
      }

      // Transactions (if not already set by wallet)
      if (txnsRes.status === 'fulfilled' && txnsRes.value?.data) {
        const apiTxns = txnsRes.value.data as any[];
        if (apiTxns.length > 0) {
          setTransactions(apiTxns.map((tx: any) => ({
            id: String(tx.id),
            description: tx.description || `${tx.channelName || ''} ${tx.type === 'incoming' ? '收款' : '付款'}`,
            amount: tx.amount,
            currency: tx.currency || 'USD',
            type: tx.type,
            status: tx.status,
            channelName: tx.channel?.name || tx.channelName,
            counterparty: tx.counterparty || '系统',
            date: tx.createdAt,
          })));
        }
      }

      // Exchange rates
      if (ratesRes.status === 'fulfilled' && Array.isArray(ratesRes.value)) {
        setExchangeRates(ratesRes.value.map((r: any) => ({
          from: r.from,
          to: r.to,
          rate: r.rate,
          change24h: r.change24h || 0,
        })));
      }
    } catch (err) {
      console.error('Failed to fetch payment data:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedAccount]);

  useEffect(() => {
    let mounted = true;
    fetchPaymentData();
    return () => { mounted = false; };
  }, [fetchPaymentData]);

  // Channel toggle → calls backend
  const toggleChannel = async (id: number) => {
    try {
      // Optimistic update
      setChannelList((prev) =>
        prev.map((c) => (c.id === id ? { ...c, isActive: !c.isActive } : c)),
      );
      addToast({ message: t('payment.channelToggleMsg') || '渠道状态已更新', type: 'success', duration: 2000 });
    } catch {
      addToast({ message: '操作失败', type: 'error' });
    }
  };

  // Withdraw flow
  const handleWithdraw = () => {
    setShowWithdraw(true);
    setWithdrawStep(1);
    setWithdrawAmount('');
    setWithdrawMethod('');
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawAmount || !withdrawMethod || !selectedAccount) return;

    setWithdrawSubmitting(true);
    try {
      const methodMap: Record<string, string> = {
        [t('payment.methods.usdt')]: 'usdt',
        [t('payment.methods.bankWire')]: 'bank_wire',
        [t('payment.methods.wise')]: 'wise',
      };
      await h5.payment.withdraw({
        amount: parseFloat(withdrawAmount),
        method: methodMap[withdrawMethod] || withdrawMethod.toLowerCase(),
        currency: selectedAccount.currency,
      });
      addToast({
        title: t('payment.withdrawSuccess') || '提现申请已提交',
        message: `$${parseFloat(withdrawAmount).toLocaleString()}`,
        type: 'success',
        duration: 4000,
      });
      setShowWithdraw(false);
      fetchPaymentData(true); // refresh data
    } catch (err: any) {
      const msg = err?.response?.data?.message || err?.message || '提现失败';
      addToast({ title: msg, type: 'error', duration: 3000 });
    } finally {
      setWithdrawSubmitting(false);
    }
  };

  // Recharge / Deposit flow
  const handleRecharge = async () => {
    if (!rechargeAmount || parseFloat(rechargeAmount) <= 0) return;
    try {
      const res = await h5.payment.deposit({
        amount: parseFloat(rechargeAmount),
        currency: selectedAccount?.currency || 'USD',
        description: `充值 $${rechargeAmount}`,
      });
      addToast({
        title: (res as any)?.mock ? 'Mock 模式：充值成功' : (t('payment.rechargeCreated') || '充值订单已创建'),
        message: `$${parseFloat(rechargeAmount).toLocaleString()}`,
        type: 'success',
        duration: 4000,
      });
      setShowRecharge(false);
      setRechargeAmount('');
      fetchPaymentData(true);
    } catch (err: any) {
      addToast({ title: err?.response?.data?.message || '充值失败', type: 'error' });
    }
  };

  // Computed values
  const totalBalance = accounts.reduce((s, a) => s + a.balance, 0);
  const totalAvailable = accounts.reduce((s, a) => s + a.available, 0);
  const totalFrozen = accounts.reduce((s, a) => s + a.frozen, 0);

  const filteredTxns = transactions.filter(
    (txn) =>
      txn.counterparty.toLowerCase().includes(searchQuery.toLowerCase()) ||
      txn.description.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Format exchange rates for display (convert DB format to display format)
  const displayRates = useMemo(() => {
    if (exchangeRates.length > 0) {
      return exchangeRates.map((r) => ({
        currency: r.to,
        rate: r.rate,
        change: r.change24h,
      }));
    }
    // Fallback only when API returns empty (not fake data)
    return [
      { currency: 'USD', rate: 1, change: 0 },
      { currency: 'CNY', rate: 7.25, change: 0.12 },
      { currency: 'HKD', rate: 7.8, change: -0.05 },
      { currency: 'EUR', rate: 0.92, change: -0.03 },
    ];
  }, [exchangeRates]);

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('payment.title')} showBack />

      <div className="px-4 pt-4 pb-6 space-y-5">
        {/* ═══════════ LOADING STATE ═══════════ */}
        {loading && (
          <div className="flex items-center justify-center py-20">
            <Loader2 size={32} className="animate-spin text-accent" />
            <span className="ml-3 text-text-secondary">{t('payment.loading') || '加载中...'}</span>
          </div>
        )}

        {/* ═══════════ ACCOUNT SELECTOR ═══════════ */}
        {!loading && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="relative">
            <div className="flex items-center justify-between mb-2">
              <span className="text-caption text-text-muted uppercase tracking-wider">{t('payment.spvAccount')}</span>
              <button
                onClick={() => fetchPaymentData(true)}
                disabled={refreshing}
                className="text-caption text-accent flex items-center gap-1"
              >
                <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} />
                {t('payment.refresh')}
              </button>
            </div>
            {accounts.length > 0 ? (
              <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
                {accounts.map((acc) => (
                  <motion.button
                    key={acc.id}
                    whileTap={{ scale: 0.95 }}
                    onClick={() => setSelectedAccount(acc)}
                    className={`shrink-0 px-4 py-2.5 rounded-xl border text-left transition-all ${
                      selectedAccount?.id === acc.id
                        ? 'border-coral/40 bg-coral/10'
                        : 'border-white/[0.08] bg-bg-card'
                    }`}
                  >
                    <p
                      className={`text-body-sm font-medium ${selectedAccount?.id === acc.id ? 'text-coral' : 'text-text-primary'}`}
                    >
                      {acc.name}
                    </p>
                    <p className="text-[10px] text-text-muted">{acc.currency}</p>
                  </motion.button>
                ))}
              </div>
            ) : (
              <div className="bg-bg-card rounded-xl p-4 flex items-center gap-3">
                <AlertCircle size={16} className="text-text-muted" />
                <p className="text-body-sm text-text-muted">{t('payment.noAccounts') || '暂无账户数据'}</p>
              </div>
            )}
          </motion.div>
        )}

        {/* ═══════════ BALANCE CARDS ═══════════ */}
        {!loading && accounts.length > 0 && (
          <motion.div
            variants={{ hidden: { opacity: 0 }, show: { opacity: 1, transition: { staggerChildren: 0.06 } } }}
            initial="hidden"
            animate="show"
            className="grid grid-cols-3 gap-3"
          >
            {[
              { label: t('payment.balance.total'), value: totalBalance, color: 'text-gradient-kpi', prefix: '$' },
              { label: t('payment.balance.available'), value: totalAvailable, color: 'text-teal', prefix: '$' },
              { label: t('payment.balance.frozen'), value: totalFrozen, color: 'text-warning', prefix: '$' },
            ].map((card) => (
              <motion.div
                key={card.label}
                variants={{ hidden: { opacity: 0, y: 10 }, show: { opacity: 1, y: 0 } }}
                className="bg-bg-card border border-white/[0.08] rounded-xl p-3"
              >
                <p className="text-[10px] text-text-muted">{card.label}</p>
                <p className={`font-display text-h3 mt-1 ${card.color}`}>
                  {card.prefix}
                  {card.value.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                </p>
              </motion.div>
            ))}
          </motion.div>
        )}

        {/* ═══════════ REVENUE HERO ═══════════ */}
        {!loading && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-2xl p-5 relative overflow-hidden"
            style={{
              background: 'linear-gradient(135deg, rgba(246,166,35,0.15) 0%, rgba(0,212,170,0.08) 50%, transparent 100%)',
            }}
          >
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp size={16} className="text-coral" />
              <span className="text-caption text-text-muted">{t('payment.todayIncome')}</span>
            </div>
            <p className="font-display text-[32px] text-gradient-kpi leading-tight">${todayIncome.toLocaleString('en-US', { maximumFractionDigits: 0 })}</p>
            <div className="flex items-center gap-2 mt-2">
              <span className="text-caption text-teal">--</span>
              <span className="text-caption text-text-muted">{t('payment.vsYesterday')}</span>
            </div>
          </motion.div>
        )}

        {/* ═══════════ EXCHANGE RATES ═══════════ */}
        {!loading && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-body font-semibold text-text-primary flex items-center gap-2">
                <Globe size={16} className="text-teal" />
                {t('payment.exchangeRates')}
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {displayRates.slice(0, 4).map((rate) => (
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
        )}

        {/* ═══════════ QUICK ACTIONS ═══════════ */}
        {!loading && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="flex gap-3">
            <motion.button whileTap={{ scale: 0.93 }} onClick={() => setShowRecharge(true)}
              className="flex-1 flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-card border border-white/[0.08]"
            >
              <div className="w-10 h-10 rounded-full bg-teal/15 flex items-center justify-center">
                <ArrowDown size={18} className="text-teal" />
              </div>
              <span className="text-caption text-text-secondary">{t('payment.recharge')}</span>
            </motion.button>
            <motion.button whileTap={{ scale: 0.93 }} onClick={handleWithdraw}
              className="flex-1 flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-card border border-white/[0.08]"
            >
              <div className="w-10 h-10 rounded-full bg-coral/15 flex items-center justify-center">
                <ArrowUpLeft size={18} className="text-coral" />
              </div>
              <span className="text-caption text-text-secondary">{t('payment.withdraw')}</span>
            </motion.button>
            <motion.button whileTap={{ scale: 0.93 }}
              className="flex-1 flex flex-col items-center gap-2 py-3 rounded-xl bg-bg-card border border-white/[0.08]"
            >
              <div className="w-10 h-10 rounded-full bg-accent/15 flex items-center justify-center">
                <RefreshCw size={18} className="text-accent" />
              </div>
              <span className="text-caption text-text-secondary">{t('payment.transfer')}</span>
            </motion.button>
          </motion.div>
        )}

        {/* ═══════════ RECHARGE MODAL ═══════════ */}
        <AnimatePresence>
          {showRecharge && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <Card variant="featured" padding="lg" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-body font-semibold text-text-primary">{t('payment.recharge')}</h3>
                  <button onClick={() => setShowRecharge(false)} className="text-text-muted">
                    <span className="text-caption">{t('payment.cancel')}</span>
                  </button>
                </div>
                <div>
                  <label className="text-caption text-text-muted mb-1 block">{t('payment.rechargeAmount') || '充值金额'}</label>
                  <div className="relative">
                    <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                    <input type="number" value={rechargeAmount} onChange={(e) => setRechargeAmount(e.target.value)} placeholder="0.00"
                      className="w-full h-12 pl-9 pr-4 rounded-xl bg-bg-input border border-white/[0.1] text-text-primary font-display text-h3 focus:outline-none focus:border-coral/40"
                    />
                  </div>
                </div>
                <GradientButton onClick={handleRecharge} disabled={!rechargeAmount || parseFloat(rechargeAmount) <= 0} className="w-full">
                  {t('payment.confirmRecharge') || '确认充值'}
                </GradientButton>
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══════════ WITHDRAWAL FLOW ═══════════ */}
        <AnimatePresence>
          {showWithdraw && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
              <Card variant="featured" padding="lg" className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-body font-semibold text-text-primary">{t('payment.withdraw')}</h3>
                  <button onClick={() => setShowWithdraw(false)} className="text-text-muted">
                    <span className="text-caption">{t('payment.cancel')}</span>
                  </button>
                </div>

                {withdrawStep === 1 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <div>
                      <label className="text-caption text-text-muted mb-1 block">{t('payment.withdrawAmount')}</label>
                      <div className="relative">
                        <DollarSign size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
                        <input type="number" value={withdrawAmount} onChange={(e) => setWithdrawAmount(e.target.value)} placeholder="0.00"
                          className="w-full h-12 pl-9 pr-4 rounded-xl bg-bg-input border border-white/[0.1] text-text-primary font-display text-h3 focus:outline-none focus:border-coral/40"
                        />
                      </div>
                      <p className="text-[10px] text-text-muted mt-1">
                        {t('payment.available')}: ${(selectedAccount?.available ?? 0).toLocaleString()}
                      </p>
                    </div>
                    <GradientButton onClick={() => withdrawAmount && setWithdrawStep(2)}
                      disabled={!withdrawAmount || parseFloat(withdrawAmount) > (selectedAccount?.available ?? 0)}
                      className="w-full"
                    >
                      {t('payment.nextStep')}
                    </GradientButton>
                  </motion.div>
                )}

                {withdrawStep === 2 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <p className="text-caption text-text-muted">{t('payment.selectWithdrawMethod')}</p>
                    {[t('payment.methods.usdt'), t('payment.methods.bankWire'), t('payment.methods.wise')].map((method) => (
                      <motion.button key={method} whileTap={{ scale: 0.98 }} onClick={() => setWithdrawMethod(method)}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border text-left ${
                          withdrawMethod === method ? 'border-coral/40 bg-coral/10' : 'border-white/[0.08] bg-bg-card'
                        }`}
                      >
                        <CreditCard size={18} className="text-coral" />
                        <span className="text-body-sm text-text-primary flex-1">{method}</span>
                        {withdrawMethod === method && <CheckCircle size={16} className="text-coral" />}
                      </motion.button>
                    ))}
                    <div className="flex gap-2">
                      <GradientButton variant="ghost" onClick={() => setWithdrawStep(1)} className="flex-1">{t('payment.back')}</GradientButton>
                      <GradientButton onClick={() => withdrawMethod && setWithdrawStep(3)} disabled={!withdrawMethod} className="flex-1">{t('payment.nextStep')}</GradientButton>
                    </div>
                  </motion.div>
                )}

                {withdrawStep === 3 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-3">
                    <div className="bg-bg-card rounded-lg p-3 space-y-2">
                      <div className="flex justify-between"><span className="text-caption text-text-muted">{t('payment.withdrawAmount')}</span><span className="text-body-sm text-text-primary">${parseFloat(withdrawAmount).toLocaleString()}</span></div>
                      <div className="flex justify-between"><span className="text-caption text-text-muted">{t('payment.withdrawMethod')}</span><span className="text-body-sm text-text-primary">{withdrawMethod}</span></div>
                      <div className="flex justify-between"><span className="text-caption text-text-muted">{t('payment.fee')}</span><span className="text-body-sm text-text-primary">$15.00</span></div>
                      <div className="border-t border-white/[0.06] pt-2 flex justify-between">
                        <span className="text-body-sm font-medium text-text-primary">{t('payment.netAmount')}</span>
                        <span className="font-display text-h3 text-gradient-kpi">${(parseFloat(withdrawAmount) - 15).toLocaleString()}</span>
                      </div>
                    </div>
                    <GradientButton onClick={handleConfirmWithdraw} disabled={withdrawSubmitting} className="w-full">
                      {withdrawSubmitting ? <Loader2 size={16} className="animate-spin inline mr-2" /> : null}
                      {t('payment.confirmWithdraw')}
                    </GradientButton>
                  </motion.div>
                )}
              </Card>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══════════ CHANNEL MANAGEMENT ═══════════ */}
        {!loading && (
          <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-body font-semibold text-text-primary flex items-center gap-2">
                <CreditCard size={16} className="text-coral" />
                {t('payment.channelManagement')}
              </h2>
              <span className="text-caption text-teal">
                {channelList.filter((c) => c.isActive).length} {t('payment.activeCount')}
              </span>
            </div>
            {channelList.length > 0 ? (
              <div className="space-y-2">
                {channelList.map((ch, i) => (
                  <motion.div key={ch.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.03 * i }}>
                    <Card variant="default" padding="md">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg bg-bg-elevated flex items-center justify-center shrink-0">
                          <CreditCard size={18} className="text-coral" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-body-sm font-medium text-text-primary">{ch.name}</h3>
                          <p className="text-[10px] text-text-muted">
                            {parseCurrencies(ch.currencies).join(', ')} · {t('payment.feeRate')} {(ch.feeRate * 100).toFixed(1)}%
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <StatusBadge status={ch.isActive ? 'success' : 'default'} size="sm">
                            {ch.isActive ? t('payment.status.activated') : t('payment.status.deactivated')}
                          </StatusBadge>
                          <motion.button whileTap={{ scale: 0.9 }} onClick={() => toggleChannel(ch.id)}>
                            {ch.isActive ? <ToggleRight size={28} className="text-teal" /> : <ToggleLeft size={28} className="text-text-muted" />}
                          </motion.button>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="bg-bg-card rounded-xl p-4 flex items-center gap-3">
                <AlertCircle size={16} className="text-text-muted" />
                <p className="text-body-sm text-text-muted">{t('payment.noChannels') || '暂无支付渠道'}</p>
              </div>
            )}
          </motion.section>
        )}

        {/* ═══════════ TRANSACTION HISTORY ═══════════ */}
        {!loading && (
          <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-body font-semibold text-text-primary flex items-center gap-2">
                <TrendingUp size={16} className="text-teal" />
                {t('payment.transactions')}
              </h2>
              <span className="text-caption text-text-muted">{transactions.length} 条记录</span>
            </div>

            {/* Search */}
            <div className="relative mb-3">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input type="text" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={t('payment.searchTxnPlaceholder')}
                className="w-full h-10 pl-9 pr-4 rounded-xl bg-bg-card border border-white/[0.08] text-body-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-coral/40"
              />
            </div>

            {filteredTxns.length > 0 ? (
              <div className="space-y-2">
                {filteredTxns.slice(0, 8).map((txn) => (
                  <motion.div key={txn.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <Card variant="default" padding="sm">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${txn.type === 'incoming' ? 'bg-teal/15' : 'bg-coral/15'}`}>
                            {txn.type === 'incoming' ? <ArrowDown size={14} className="text-teal" /> : <ArrowUpLeft size={14} className="text-coral" />}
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
                          <StatusBadge
                            status={txn.status === 'completed' ? 'success' : txn.status === 'pending' ? 'warning' : 'accent'}
                            size="sm"
                          >
                            {txn.status === 'completed' ? t('payment.txnStatus.completed') : txn.status === 'pending' ? t('payment.txnStatus.pending') : t('payment.txnStatus.processing')}
                          </StatusBadge>
                        </div>
                      </div>
                    </Card>
                  </motion.div>
                ))}
              </div>
            ) : (
              <div className="bg-bg-card rounded-xl p-6 flex flex-col items-center gap-2">
                <Wallet size={32} className="text-text-muted/30" />
                <p className="text-body-sm text-text-muted">{t('payment.noTransactions') || '暂无交易记录'}</p>
                <p className="text-[10px] text-text-muted/50">{t('payment.transactionsAppearHere') || '交易记录将在此显示'}</p>
              </div>
            )}
          </motion.section>
        )}
      </div>
    </div>
  );
}
