import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Globe, ArrowUpRight, ArrowDownRight, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import { usePageTitle } from '@/hooks/usePageTitle';
import { h5 } from '@/lib/api';

interface MockRate {
  id: string;
  country: string;
  flag: string;
  type: 'corporate' | 'vat' | 'personal' | 'withholding';
  rate: number;
  effective: string;
}

const FALLBACK_RATES: MockRate[] = [
  { id: 'r1', country: 'Samoa', flag: '🇼🇸', type: 'corporate', rate: 0, effective: '2024-01' },
  { id: 'r2', country: 'BVI', flag: '🇻🇬', type: 'corporate', rate: 0, effective: '2024-01' },
  { id: 'r3', country: 'Hong Kong', flag: '🇭🇰', type: 'corporate', rate: 8.25, effective: '2024-01' },
  { id: 'r4', country: 'Singapore', flag: '🇸🇬', type: 'corporate', rate: 17, effective: '2024-01' },
  { id: 'r5', country: 'Hainan', flag: '🇨🇳', type: 'corporate', rate: 15, effective: '2020-01' },
  { id: 'r6', country: 'Mainland CN', flag: '🇨🇳', type: 'corporate', rate: 25, effective: '2024-01' },
  { id: 'r7', country: 'USA-DE', flag: '🇺🇸', type: 'corporate', rate: 21, effective: '2024-01' },
  { id: 'r8', country: 'UK', flag: '🇬🇧', type: 'corporate', rate: 25, effective: '2023-04' },
  { id: 'r9', country: 'EU Standard VAT', flag: '🇪🇺', type: 'vat', rate: 21, effective: '2024-01' },
  { id: 'r10', country: 'UK VAT', flag: '🇬🇧', type: 'vat', rate: 20, effective: '2024-01' },
  { id: 'r11', country: 'Hainan Withholding', flag: '🇨🇳', type: 'withholding', rate: 10, effective: '2020-01' },
  { id: 'r12', country: 'USA Withholding', flag: '🇺🇸', type: 'withholding', rate: 30, effective: '2024-01' },
];

const TYPE_LABEL: Record<MockRate['type'], string> = {
  corporate: 'tax.typeCorporate',
  vat: 'tax.typeVat',
  personal: 'tax.typePersonal',
  withholding: 'tax.typeWithholding',
};

export default function TaxRates() {
  const { t } = useTranslation();
  usePageTitle(t('tax.ratesTitle') || '税率表');

  const [rows, setRows] = useState<MockRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res: any = await h5.tax.rates();
      const raw = Array.isArray(res) ? res : (res?.data || res?.items || []);
      if (Array.isArray(raw) && raw.length > 0) {
        setRows(raw as MockRate[]);
      } else {
        setRows(FALLBACK_RATES);
      }
    } catch (e: any) {
      setLoadError(e?.message || '加载失败');
      setRows(FALLBACK_RATES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('tax.ratesTitle') || '税率表'} showBack />
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-teal/15 via-teal/5 to-transparent"
      >
        <div className="flex items-center justify-between mb-2">
          <Globe size={24} className="text-teal" />
          <button onClick={loadData} disabled={loading} className="text-caption text-accent flex items-center gap-1">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
        </div>
        <h1 className="text-2xl font-bold text-text-primary">{t('tax.ratesTitle') || '全球税率表'}</h1>
        <p className="text-[15px] text-text-secondary mt-1">{t('tax.ratesSubtitle') || `${rows.length} 个国家/地区最新税率`}</p>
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
            <Loader2 className="animate-spin text-teal" size={28} />
          </div>
        ) : rows.length === 0 ? (
          <p className="text-center text-text-muted py-12">暂无税率数据</p>
        ) : (
          rows.map((row, idx) => {
            const isHigh = row.rate >= 20;
            return (
              <motion.div
                key={row.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.04 }}
              >
                <Card variant="default" padding="md">
                  <div className="flex items-center gap-3">
                    <span className="text-2xl">{row.flag}</span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-body-sm font-medium text-text-primary">{row.country}</p>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-coral/10 text-coral">
                          {t(TYPE_LABEL[row.type])}
                        </span>
                      </div>
                      <p className="text-[10px] text-text-muted">自 {row.effective}</p>
                    </div>
                    <div className="text-right shrink-0 flex items-center gap-1">
                      {isHigh ? (
                        <ArrowUpRight size={14} className="text-coral" />
                      ) : (
                        <ArrowDownRight size={14} className="text-teal" />
                      )}
                      <span className={`font-display text-h3 ${row.rate === 0 ? 'text-teal' : isHigh ? 'text-coral' : 'text-text-primary'}`}>
                        {row.rate === 0 ? '0' : row.rate}<span className="text-caption text-text-muted">%</span>
                      </span>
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
