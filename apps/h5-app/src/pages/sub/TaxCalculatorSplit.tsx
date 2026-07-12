import { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Calculator,
  TrendingUp,
  BarChart3,
  Wallet,
  ChevronRight,
  Sparkles,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import GradientButton from '@/components/shared/GradientButton';
import { usePageTitle } from '@/hooks/usePageTitle';

const STRUCTURE_RESULT_KEYS = [
  { nameKey: 'tax.pureMainland', key: 'mainland', tax: 95000, color: '#EF4444', rateKey: 'tax.rateMainland' },
  { nameKey: 'tax.hainanOnly', key: 'hainan', tax: 75000, color: '#60A5FA', rateKey: 'tax.rateHainan' },
  { nameKey: 'tax.hainanSamoa', key: 'hainanSamoa', tax: 45000, color: '#00D4AA', rateKey: 'tax.rateHainanSamoa', featured: true },
  { nameKey: 'tax.pureOffshore', key: 'offshore', tax: 42000, color: '#A78BFA', rateKey: 'tax.rateOffshore' },
];

const MARKET_OPTION_KEYS = [
  { value: 'sea', labelKey: 'tax.marketSea', flag: '🇹🇭' },
  { value: 'euus', labelKey: 'tax.marketEuUs', flag: '🇪🇺' },
  { value: 'me', labelKey: 'tax.marketMe', flag: '🇸🇦' },
  { value: 'latam', labelKey: 'tax.marketLatam', flag: '🇧🇷' },
];

const STRUCTURE_OPTION_KEYS = [
  { value: 'mainland', labelKey: 'tax.structureMainland' },
  { value: 'hainan', labelKey: 'tax.structureHainan' },
  { value: 'offshore', labelKey: 'tax.structureOffshore' },
];

function AnimatedNumber({ value, duration, start }: { value: number; duration: number; start: boolean }) {
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!start) { setDisplay(0); return; }
    const startTime = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const progress = Math.min((now - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.floor(eased * value));
      if (progress < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, value, duration]);
  return <>{display.toLocaleString()}</>;
}

export default function TaxCalculatorSplit() {
  const { t } = useTranslation();
  usePageTitle(t('tax.title'));
  const [revenue, setRevenue] = useState('500000');
  const [margin, setMargin] = useState(40);
  const [targetMarket, setTargetMarket] = useState('sea');
  const [structure, setStructure] = useState('mainland');
  const [showResults, setShowResults] = useState(false);

  const structureResults = useMemo(
    () => STRUCTURE_RESULT_KEYS.map((item) => ({
      name: t(item.nameKey),
      key: item.key,
      tax: item.tax,
      color: item.color,
      rate: t(item.rateKey),
      featured: item.featured,
    })),
    [t],
  );

  const marketOptions = useMemo(
    () => MARKET_OPTION_KEYS.map((item) => ({ value: item.value, label: t(item.labelKey), flag: item.flag })),
    [t],
  );

  const structureOptions = useMemo(
    () => STRUCTURE_OPTION_KEYS.map((item) => ({ value: item.value, label: t(item.labelKey) })),
    [t],
  );

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('tax.heroTitle')} showBack />
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-coral/20 via-coral/10 to-transparent"
      >
        <Calculator size={24} className="text-coral mb-2" />
        <h1 className="text-2xl font-bold text-text-primary">{t('tax.title')}</h1>
        <p className="text-[15px] text-text-secondary mt-1">{t('tax.subtitle')}</p>
      </motion.div>

      <div className="px-4 pt-5 pb-6 space-y-5">
        <Card variant="default" padding="lg">
          <h2 className="text-h3 text-text-primary mb-4 flex items-center gap-2">
            <TrendingUp size={18} className="text-coral" />
            {t('tax.inputData')}
          </h2>
          <div className="space-y-4">
            <div>
              <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.annualRevenue')}</label>
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-lg">$</span>
                <input
                  type="number"
                  value={revenue}
                  onChange={(e) => setRevenue(e.target.value)}
                  className="w-full h-[52px] pl-10 pr-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40"
                />
              </div>
            </div>

            <div>
              <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.grossMargin')}</label>
              <div className="flex items-center justify-between mb-2">
                <span className="font-display text-xl text-coral">{margin}%</span>
              </div>
              <input
                type="range" min={0} max={100} value={margin}
                onChange={(e) => setMargin(Number(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer accent-coral bg-white/10"
              />
              <div className="flex gap-2 mt-3 flex-wrap">
                {[10, 20, 30, 40, 50].map((v) => (
                  <button
                    key={v}
                    onClick={() => setMargin(v)}
                    className={`px-3 py-1.5 rounded-md text-[13px] transition-all ${
                      margin === v ? 'bg-coral text-bg-dark font-medium' : 'bg-bg-elevated text-text-secondary'
                    }`}
                  >
                    {v}%
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.targetMarket')}</label>
              <select
                value={targetMarket}
                onChange={(e) => setTargetMarket(e.target.value)}
                className="w-full h-[52px] px-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40"
              >
                {marketOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.flag} {opt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.currentStructure')}</label>
              <select
                value={structure}
                onChange={(e) => setStructure(e.target.value)}
                className="w-full h-[52px] px-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40"
              >
                {structureOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div className="pt-2">
              <GradientButton onClick={() => setShowResults(true)}>
                <Calculator size={18} />
                {t('tax.calculate')}
              </GradientButton>
            </div>
          </div>
        </Card>

        <AnimatePresence>
          {showResults && (
            <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }}>
              <Card variant="default" padding="lg" className="mb-5">
                <h2 className="text-h3 text-text-primary mb-1 flex items-center gap-2">
                  <BarChart3 size={18} className="text-coral" />
                  {t('tax.comparisonResult')}
                </h2>
                <p className="text-caption text-text-muted mb-4">
                  {t('tax.basedOn')} ${Number(revenue).toLocaleString()} {t('tax.revenue')} × {margin}% {t('tax.grossMargin')}
                </p>
                <div className="space-y-3">
                  {structureResults.map((item, i) => (
                    <div
                      key={item.name}
                      className={`flex items-center gap-3 p-3 rounded-md ${
                        item.featured ? 'bg-teal/5 border border-teal/20' : 'bg-bg-elevated/50'
                      }`}
                    >
                      <div className="w-1 h-10 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-body font-medium text-text-primary">{item.name}</span>
                          {item.featured && (
                            <span className="px-2 py-0.5 rounded-full bg-teal/15 text-teal text-[11px] font-medium">
                              {t('tax.best')}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5 h-3 bg-white/5 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${(item.tax / 95000) * 100}%` }}
                            transition={{ delay: 0.2 + i * 0.15, duration: 0.6 }}
                            className="h-full rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-display text-body font-semibold" style={{ color: item.color }}>
                          ${item.tax.toLocaleString()}
                        </p>
                        <p className="text-caption text-text-muted">{item.rate}</p>
                      </div>
                      <ChevronRight size={16} className="text-text-muted shrink-0" />
                    </div>
                  ))}
                </div>
              </Card>

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="mb-5 rounded-xl p-6 bg-gradient-to-r from-coral to-[hsl(38,80%,45%)] text-center"
              >
                <p className="text-[14px] font-medium text-bg-dark/70">{t('tax.savingsHint')}</p>
                <p className="font-display text-[36px] font-bold text-bg-dark mt-2">
                  $<AnimatedNumber value={50000} duration={1200} start={showResults} />
                </p>
                <p className="text-[14px] text-bg-dark/70 mt-1">{t('tax.savingsRate')}: 52.6%</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2 text-caption text-text-muted">
          <Sparkles size={12} className="text-coral" />
          <span>{t('tax.aiKnowledgeBase')}</span>
        </div>
      </div>
    </div>
  );
}
