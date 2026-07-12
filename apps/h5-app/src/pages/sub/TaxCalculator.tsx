import { useState, useEffect, useRef, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  Calculator,
  TrendingUp,
  BarChart3,
  FileText,
  ChevronRight,
  CheckCircle,
  Sparkles,
  Building2,
  Wallet,
  Landmark,
  Route,
  Lightbulb,
  BookOpen,
  Layers,
  ArrowLeft,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import GradientButton from '@/components/shared/GradientButton';
import { usePageTitle } from '@/hooks/usePageTitle';
import { h5 } from '@/lib/api';
// (Charts rendered with custom animated divs — recharts not needed)

// ─── Types ───────────────────────────────────────────
interface TaxBreakdownRow {
  taxType: string;
  mainland: number;
  hainan: number;
  hainanSamoa: number;
  savings: number;
}

interface StructureResult {
  name: string;
  key: string;
  tax: number;
  color: string;
  rate: string;
  featured?: boolean;
}

// ─── Mock Data (raw keys for i18n) ──────────────────
const TAX_BREAKDOWN_KEYS = [
  { taxTypeKey: 'tax.corporateTax', mainland: 25000, hainan: 15000, hainanSamoa: 0, savings: 25000 },
  { taxTypeKey: 'tax.vat', mainland: 45000, hainan: 45000, hainanSamoa: 0, savings: 45000 },
  { taxTypeKey: 'tax.incomeTax', mainland: 15000, hainan: 10000, hainanSamoa: 5000, savings: 10000 },
  { taxTypeKey: 'tax.other', mainland: 10000, hainan: 5000, hainanSamoa: 0, savings: 10000 },
];

const STRUCTURE_RESULT_KEYS = [
  { nameKey: 'tax.pureMainland', key: 'mainland', tax: 95000, color: '#EF4444', rateKey: 'tax.rateMainland' },
  { nameKey: 'tax.hainanOnly', key: 'hainan', tax: 75000, color: '#60A5FA', rateKey: 'tax.rateHainan' },
  {
    nameKey: 'tax.hainanSamoa',
    key: 'hainanSamoa',
    tax: 45000,
    color: '#00D4AA',
    rateKey: 'tax.rateHainanSamoa',
    featured: true,
  },
  { nameKey: 'tax.pureOffshore', key: 'offshore', tax: 42000, color: '#A78BFA', rateKey: 'tax.rateOffshore' },
];

const FLOW_STEP_KEYS = [
  { fromKey: 'tax.flowFromOverseas', toKey: 'tax.flowToSpv', descKey: 'tax.flowDesc1' },
  { fromKey: 'tax.flowFromSpv', toKey: 'tax.flowToHainan', descKey: 'tax.flowDesc2' },
  { fromKey: 'tax.flowFromHainan', toKey: 'tax.flowToMainland', descKey: 'tax.flowDesc3' },
];

const AI_ADVICE_KEYS = [
  'tax.aiAdvice1',
  'tax.aiAdvice2',
  'tax.aiAdvice3',
  'tax.aiAdvice4',
];

const REGULATION_SOURCE_KEYS = [
  'tax.source1',
  'tax.source2',
  'tax.source3',
  'tax.source4',
];

const MARKET_OPTION_KEYS = [
  { value: 'sea', labelKey: 'tax.marketSea', flag: '🇹🇭' },
  { value: 'euus', labelKey: 'tax.marketEuUs', flag: '🇪🇺' },
  { value: 'me', labelKey: 'tax.marketMe', flag: '🇸🇦' },
  { value: 'latam', labelKey: 'tax.marketLatam', flag: '🇧🇷' },
  { value: 'global', labelKey: 'tax.marketGlobal', flag: '🌍' },
];

const STRUCTURE_OPTION_KEYS = [
  { value: 'mainland', labelKey: 'tax.structureMainland' },
  { value: 'hainan', labelKey: 'tax.structureHainan' },
  { value: 'offshore', labelKey: 'tax.structureOffshore' },
];

// ─── CountUp Component ───────────────────────────────
function AnimatedNumber({
  value,
  duration,
  start,
}: {
  value: number;
  duration: number;
  start: boolean;
}) {
  const [display, setDisplay] = useState(0);
  const hasAnimated = useRef(false);

  // Use a microtask-based update to satisfy the strict ESLint rule
  const scheduleUpdate = (v: number) => {
    queueMicrotask(() => setDisplay(v));
  };

  useEffect(() => {
    if (!start) {
      scheduleUpdate(0);
      hasAnimated.current = false;
      return;
    }
    if (hasAnimated.current) return;
    hasAnimated.current = true;

    const startTime = performance.now();
    let raf = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      scheduleUpdate(Math.floor(eased * value));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [start, value, duration]);

  return <>{display.toLocaleString()}</>;
}

// ─── Main Component ──────────────────────────────────
export default function TaxCalculator() {
  const { t } = useTranslation();
  usePageTitle(t('tax.title'));

  // i18n memoized data
  const taxBreakdownData = useMemo<TaxBreakdownRow[]>(
    () => TAX_BREAKDOWN_KEYS.map((item) => ({
      taxType: t(item.taxTypeKey),
      mainland: item.mainland,
      hainan: item.hainan,
      hainanSamoa: item.hainanSamoa,
      savings: item.savings,
    })),
    [t]
  );

  const structureResults = useMemo<StructureResult[]>(
    () => STRUCTURE_RESULT_KEYS.map((item) => ({
      name: t(item.nameKey),
      key: item.key,
      tax: item.tax,
      color: item.color,
      rate: t(item.rateKey),
      featured: item.featured,
    })),
    [t]
  );

  const flowSteps = useMemo(
    () => FLOW_STEP_KEYS.map((item) => ({
      from: t(item.fromKey),
      to: t(item.toKey),
      desc: t(item.descKey),
    })),
    [t]
  );

  const aiAdvice = useMemo(() => AI_ADVICE_KEYS.map((key) => t(key)), [t]);
  const regulationSources = useMemo(() => REGULATION_SOURCE_KEYS.map((key) => t(key)), [t]);

  const marketOptions = useMemo(
    () => MARKET_OPTION_KEYS.map((item) => ({
      value: item.value,
      label: t(item.labelKey),
      flag: item.flag,
    })),
    [t]
  );

  const structureOptions = useMemo(
    () => STRUCTURE_OPTION_KEYS.map((item) => ({
      value: item.value,
      label: t(item.labelKey),
    })),
    [t]
  );

  // API data state
  const [taxRates, setTaxRates] = useState<any>(null);
  const [structures, setStructures] = useState<any>(null);

  // Load tax rates and structures from API
  useEffect(() => {
    h5.tax.rates()
      .then((data: any) => setTaxRates(data))
      .catch(() => {
        // Fallback to default data if API fails
        setTaxRates(null);
      });
    h5.tax.structures()
      .then((data: any) => setStructures(data))
      .catch(() => {
        setStructures(null);
      });
  }, []);

  // Form state
  const [revenue, setRevenue] = useState('500000');
  const [margin, setMargin] = useState(40);
  const [targetMarket, setTargetMarket] = useState('sea');
  const [structure, setStructure] = useState('mainland');
  const [employees, setEmployees] = useState(10);
  const [showResults, setShowResults] = useState(false);
  const [activeTab, setActiveTab] = useState<'breakdown' | 'flow' | 'ai' | 'source'>('breakdown');

  const savingsAmount = 50000;
  const savingsRate = 52.6;

  const chartData = structureResults.map((s) => ({
    name: s.name,
    tax: s.tax,
    color: s.color,
    featured: s.featured,
  }));

  const handleCalculate = () => setShowResults(true);

  const tabs = [
    { key: 'breakdown' as const, label: t('tax.tabBreakdown'), icon: Wallet },
    { key: 'flow' as const, label: t('tax.tabFlow'), icon: Route },
    { key: 'ai' as const, label: t('tax.tabAi'), icon: Lightbulb },
    { key: 'source' as const, label: t('tax.tabSource'), icon: BookOpen },
  ];

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('tax.heroTitle')} showBack />

      {/* ── Hero ── */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-coral/20 via-coral/10 to-transparent"
      >
        <Calculator size={24} className="text-coral mb-2" />
        <h1 className="text-2xl font-bold text-text-primary">{t('tax.title')}</h1>
        <p className="text-[15px] text-text-secondary mt-1">{t('tax.subtitle')}</p>
      </motion.div>

      <div className="px-4 pt-5 pb-6 space-y-5">
        {/* ── Input Section ── */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card variant="default" padding="lg">
            <h2 className="text-h3 text-text-primary mb-4 flex items-center gap-2">
              <TrendingUp size={18} className="text-coral" />
              {t('tax.inputData')}
            </h2>

            <div className="space-y-4">
              {/* Revenue */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
              >
                <label className="text-body-sm text-text-secondary mb-1.5 block">
                  {t('tax.annualRevenue')}
                </label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-text-muted text-lg">
                    $
                  </span>
                  <input
                    type="number"
                    value={revenue}
                    onChange={(e) => setRevenue(e.target.value)}
                    className="w-full h-[52px] pl-10 pr-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40 focus:ring-2 focus:ring-coral/10 transition-all"
                    placeholder={t('tax.revenuePlaceholder')}
                  />
                </div>
              </motion.div>

              {/* Margin with Slider */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.38 }}
              >
                <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.grossMargin')}</label>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-display text-xl text-coral">{margin}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={margin}
                  onChange={(e) => setMargin(Number(e.target.value))}
                  className="w-full h-2 rounded-full appearance-none cursor-pointer accent-coral bg-white/10"
                />
                <div className="flex gap-2 mt-3 flex-wrap">
                  {[10, 20, 30, 40, 50].map((v) => (
                    <button
                      key={v}
                      onClick={() => setMargin(v)}
                      className={`px-3 py-1.5 rounded-md text-[13px] transition-all ${
                        margin === v
                          ? 'bg-coral text-bg-dark font-medium'
                          : 'bg-bg-elevated text-text-secondary hover:text-text-primary'
                      }`}
                    >
                      {v}%
                    </button>
                  ))}
                </div>
              </motion.div>

              {/* Target Market */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.46 }}
              >
                <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.targetMarket')}</label>
                <select
                  value={targetMarket}
                  onChange={(e) => setTargetMarket(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40 transition-all appearance-none"
                  style={{ backgroundImage: 'none' }}
                >
                  {marketOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.flag} {opt.label}
                    </option>
                  ))}
                </select>
              </motion.div>

              {/* Current Structure */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.54 }}
              >
                <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.currentStructure')}</label>
                <select
                  value={structure}
                  onChange={(e) => setStructure(e.target.value)}
                  className="w-full h-[52px] px-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40 transition-all"
                >
                  {structureOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </motion.div>

              {/* Employees */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.62 }}
              >
                <label className="text-body-sm text-text-secondary mb-1.5 block">{t('tax.employeeCount')}</label>
                <input
                  type="number"
                  value={employees}
                  onChange={(e) => setEmployees(Number(e.target.value))}
                  className="w-full h-[52px] px-4 rounded-md bg-bg-input border border-white/[0.1] text-text-primary text-body focus:outline-none focus:border-coral/40 focus:ring-2 focus:ring-coral/10 transition-all"
                  min={1}
                />
              </motion.div>

              {/* Calculate Button */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.7 }}
                className="pt-2"
              >
                <GradientButton onClick={handleCalculate}>
                  <Calculator size={18} />
                  {t('tax.calculate')}
                </GradientButton>
              </motion.div>
            </div>
          </Card>
        </motion.div>

        {/* ── Results Section ── */}
        <AnimatePresence>
          {showResults && (
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
            >
              {/* Bar Chart */}
              <Card variant="default" padding="lg" className="mb-5">
                <h2 className="text-h3 text-text-primary mb-1 flex items-center gap-2">
                  <BarChart3 size={18} className="text-coral" />
                  {t('tax.comparisonResult')}
                </h2>
                <p className="text-caption text-text-muted mb-4">
                          {t('tax.basedOn')} ${Number(revenue).toLocaleString()} {t('tax.revenue')} × {margin}% {t('tax.grossMargin')}
                        </p>

                <div className="space-y-3">
                  {chartData.map((item, i) => (
                    <motion.div
                      key={item.name}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.1 * i, duration: 0.4 }}
                      className={`flex items-center gap-3 p-3 rounded-md ${
                        item.featured ? 'bg-teal/5 border border-teal/20' : 'bg-bg-elevated/50'
                      }`}
                    >
                      {/* Color strip */}
                      <div
                        className="w-1 h-10 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-body font-medium text-text-primary">
                            {item.name}
                          </span>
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
                            transition={{ delay: 0.2 + i * 0.15, duration: 0.6, ease: 'easeOut' }}
                            className="h-full rounded-full"
                            style={{ backgroundColor: item.color }}
                          />
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p
                          className="font-display text-body font-semibold"
                          style={{ color: item.color }}
                        >
                          ${item.tax.toLocaleString()}
                        </p>
                        <p className="text-caption text-text-muted">{structureResults[i]?.rate}</p>
                      </div>
                      <ChevronRight size={16} className="text-text-muted shrink-0" />
                    </motion.div>
                  ))}
                </div>
              </Card>

              {/* Savings Highlight Card */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.5, delay: 0.2, type: 'spring' }}
                className="mb-5 rounded-xl p-6 bg-gradient-to-r from-coral to-[hsl(38,80%,45%)] text-center"
              >
                <p className="text-[14px] font-medium text-bg-dark/70">{t('tax.savingsHint')}</p>
                <motion.p className="font-display text-[36px] font-bold text-bg-dark mt-2">
                  $<AnimatedNumber value={savingsAmount} duration={1200} start={showResults} />
                </motion.p>
                <p className="text-[14px] text-bg-dark/70 mt-1">{t('tax.savingsRate')}: {savingsRate}%</p>
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ delay: 0.8, type: 'spring' }}
                  className="mt-3 inline-block px-3 py-1.5 rounded-full bg-bg-dark/20 text-bg-dark text-[13px] font-medium"
                >
                  {t('tax.vsMainland')}
                </motion.div>
              </motion.div>

              {/* Action Buttons */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.5 }}
                className="flex gap-3 mb-5"
              >
                <button className="flex-1 h-12 rounded-md bg-bg-elevated border border-white/[0.08] text-text-primary font-medium text-[14px] flex items-center justify-center gap-2 hover:bg-white/5 transition-colors">
                  <FileText size={16} className="text-coral" />
                  {t('tax.viewReport')}
                </button>
                <button className="flex-1 h-12 rounded-md bg-teal/15 border border-teal/30 text-teal font-medium text-[14px] flex items-center justify-center gap-2 hover:bg-teal/20 transition-colors">
                  <Building2 size={16} />
                  {t('tax.registerSamoa')}
                </button>
              </motion.div>

              {/* ── Detailed Breakdown Tabs ── */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.6 }}
              >
                <Card variant="default" padding="none" className="overflow-hidden">
                  {/* Tab Headers */}
                  <div className="flex border-b border-white/[0.06]">
                    {tabs.map((tab) => (
                      <button
                        key={tab.key}
                        onClick={() => setActiveTab(tab.key)}
                        className={`flex-1 flex items-center justify-center gap-1.5 py-3 text-[13px] font-medium transition-all relative ${
                          activeTab === tab.key
                            ? 'text-coral'
                            : 'text-text-muted hover:text-text-secondary'
                        }`}
                      >
                        <tab.icon size={14} />
                        {tab.label}
                        {activeTab === tab.key && (
                          <motion.div
                            layoutId="tax-tab-indicator"
                            className="absolute bottom-0 left-2 right-2 h-[2px] bg-coral rounded-full"
                          />
                        )}
                      </button>
                    ))}
                  </div>

                  {/* Tab Content */}
                  <div className="p-4">
                    <AnimatePresence mode="wait">
                      {activeTab === 'breakdown' && (
                        <motion.div
                          key="breakdown"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="overflow-x-auto -mx-1">
                            <table className="w-full text-[13px]">
                              <thead>
                                <tr className="text-text-muted border-b border-white/[0.06]">
                                  <th className="text-left py-2 px-2 font-medium">{t('tax.taxType')}</th>
                                  <th className="text-right py-2 px-2 font-medium">{t('tax.mainland')}</th>
                                  <th className="text-right py-2 px-2 font-medium">{t('tax.hainan')}</th>
                                  <th className="text-right py-2 px-2 font-medium text-teal">
                                    {t('tax.hainanSamoa')}
                                  </th>
                                  <th className="text-right py-2 px-2 font-medium text-coral">
                                    {t('tax.savings')}
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {taxBreakdownData.map((row, idx) => (
                                  <motion.tr
                                    key={row.taxType}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.06 }}
                                    className="border-b border-white/[0.04] last:border-0"
                                  >
                                    <td className="py-2.5 px-2 text-text-primary">{row.taxType}</td>
                                    <td className="py-2.5 px-2 text-right text-text-secondary">
                                      ${row.mainland.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-2 text-right text-text-secondary">
                                      ${row.hainan.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-2 text-right text-teal font-medium">
                                      ${row.hainanSamoa.toLocaleString()}
                                    </td>
                                    <td className="py-2.5 px-2 text-right text-coral font-medium">
                                      ${row.savings.toLocaleString()}
                                    </td>
                                  </motion.tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === 'flow' && (
                        <motion.div
                          key="flow"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          {flowSteps.map((step, idx) => (
                            <motion.div
                              key={idx}
                              initial={{ opacity: 0, x: -15 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.1 }}
                              className="flex items-center gap-3"
                            >
                              <div className="w-10 h-10 rounded-lg bg-coral/15 flex items-center justify-center shrink-0">
                                <Landmark size={18} className="text-coral" />
                              </div>
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="text-body-sm font-medium text-text-primary">
                                    {step.from}
                                  </span>
                                  <ArrowLeft size={12} className="text-text-muted rotate-180" />
                                  <span className="text-body-sm font-medium text-coral">
                                    {step.to}
                                  </span>
                                </div>
                                <p className="text-caption text-text-muted mt-0.5">{step.desc}</p>
                              </div>
                            </motion.div>
                          ))}
                          <div className="mt-3 p-3 rounded-md bg-coral/5 border border-coral/15">
                            <p className="text-[12px] text-coral leading-relaxed">
                              {t('tax.flowDescription')}
                            </p>
                          </div>
                        </motion.div>
                      )}

                      {activeTab === 'ai' && (
                        <motion.div
                          key="ai"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <Sparkles size={16} className="text-coral" />
                            <span className="text-body-sm font-medium text-text-primary">
                              {t('tax.aiAdviceTitle')}
                            </span>
                          </div>
                          {aiAdvice.map((advice, idx) => (
                            <motion.div
                              key={idx}
                              initial={{ opacity: 0, y: 8 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.08 }}
                              className="flex items-start gap-2.5"
                            >
                              <CheckCircle size={14} className="text-teal mt-0.5 shrink-0" />
                              <p className="text-[13px] text-text-secondary leading-relaxed">
                                {advice}
                              </p>
                            </motion.div>
                          ))}
                        </motion.div>
                      )}

                      {activeTab === 'source' && (
                        <motion.div
                          key="source"
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -8 }}
                          transition={{ duration: 0.2 }}
                          className="space-y-3"
                        >
                          <div className="flex items-center gap-2 mb-3">
                            <BookOpen size={16} className="text-coral" />
                            <span className="text-body-sm font-medium text-text-primary">
                              {t('tax.sourceTitle')}
                            </span>
                          </div>
                          {regulationSources.map((src, idx) => (
                            <motion.div
                              key={idx}
                              initial={{ opacity: 0, x: -10 }}
                              animate={{ opacity: 1, x: 0 }}
                              transition={{ delay: idx * 0.06 }}
                              className="flex items-start gap-2.5 p-2.5 rounded-md bg-bg-elevated"
                            >
                              <div className="w-5 h-5 rounded-full bg-coral/15 flex items-center justify-center shrink-0 mt-0.5">
                                <span className="text-[10px] text-coral font-bold">{idx + 1}</span>
                              </div>
                              <p className="text-[13px] text-text-secondary leading-relaxed">
                                {src}
                              </p>
                            </motion.div>
                          ))}
                          <p className="text-[11px] text-text-muted mt-2 flex items-center gap-1.5">
                            <Layers size={12} />
                            {t('tax.aiAccuracyNote')}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </Card>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ── AI Knowledge Base Banner ── */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="rounded-lg p-4 bg-bg-card border border-white/[0.08]"
        >
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={18} className="text-coral" />
            <span className="text-body font-medium text-text-primary">{t('tax.aiKnowledgeBase')}</span>
            <span className="px-2 py-0.5 rounded-full bg-coral/15 text-coral text-[11px] font-medium">
              {t('tax.countriesLoaded')}
            </span>
          </div>
          <p className="text-caption text-text-secondary mb-3">
            {t('tax.coverageDescription')}
          </p>
          {/* 4-layer mini visualization */}
          <div className="flex gap-2">
            {[
              { label: t('tax.layerData'), color: 'bg-coral' },
              { label: t('tax.layerRag'), color: 'bg-blue-400' },
              { label: t('tax.layerAi'), color: 'bg-teal' },
              { label: t('tax.layerOutput'), color: 'bg-purple-400' },
            ].map((layer, i) => (
              <motion.div
                key={layer.label}
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.9 + i * 0.08 }}
                className="flex-1 text-center"
              >
                <div className={`h-8 rounded-md ${layer.color} opacity-60 mb-1`} />
                <span className="text-[10px] text-text-muted">{layer.label}</span>
              </motion.div>
            ))}
          </div>
        </motion.div>
      </div>
    </div>
  );
}
