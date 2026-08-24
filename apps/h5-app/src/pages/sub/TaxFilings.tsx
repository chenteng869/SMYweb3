import { useState, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { FileText, CheckCircle, Clock, AlertCircle, Loader2, RefreshCw, AlertTriangle } from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import StatusBadge from '@/components/shared/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import h5Api from '@/lib/api';

interface MockFiling {
  id: string;
  period: string;
  type: 'quarterly' | 'annual' | 'monthly';
  amount: number;
  currency: string;
  status: 'paid' | 'submitted' | 'draft' | 'overdue';
  dueDate: string;
  submittedAt?: string;
}

const FALLBACK_FILINGS: MockFiling[] = [
  { id: 'f1', period: '2025-Q1', type: 'quarterly', amount: 12500, currency: 'USD', status: 'paid', dueDate: '2025-04-30', submittedAt: '2025-04-25' },
  { id: 'f2', period: '2025-Q2', type: 'quarterly', amount: 15800, currency: 'USD', status: 'submitted', dueDate: '2025-07-31', submittedAt: '2025-07-28' },
  { id: 'f3', period: '2025-Q3', type: 'quarterly', amount: 14200, currency: 'USD', status: 'draft', dueDate: '2025-10-31' },
  { id: 'f4', period: '2024-Annual', type: 'annual', amount: 48000, currency: 'USD', status: 'paid', dueDate: '2025-04-30', submittedAt: '2025-04-15' },
  { id: 'f5', period: '2025-06', type: 'monthly', amount: 3200, currency: 'USD', status: 'paid', dueDate: '2025-07-15', submittedAt: '2025-07-12' },
  { id: 'f6', period: '2025-05', type: 'monthly', amount: 2800, currency: 'USD', status: 'overdue', dueDate: '2025-06-15' },
];

const STATUS_INFO: Record<MockFiling['status'], { label: string; tone: 'success' | 'warning' | 'default' | 'danger'; icon: typeof CheckCircle }> = {
  paid: { label: 'filing.paid', tone: 'success', icon: CheckCircle },
  submitted: { label: 'filing.submitted', tone: 'warning', icon: Clock },
  draft: { label: 'filing.draft', tone: 'default', icon: FileText },
  overdue: { label: 'filing.overdue', tone: 'danger', icon: AlertCircle },
};

export default function TaxFilings() {
  const { t } = useTranslation();
  usePageTitle(t('tax.filingsTitle') || '申报记录');

  const [rows, setRows] = useState<MockFiling[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const res: any = await h5Api.get('/tax/filings');
      const raw = Array.isArray(res) ? res : (res?.data || res?.items || []);
      if (Array.isArray(raw) && raw.length > 0) {
        setRows(raw as MockFiling[]);
      } else {
        setRows(FALLBACK_FILINGS);
      }
    } catch (e: any) {
      setLoadError(e?.message || '加载失败');
      setRows(FALLBACK_FILINGS);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('tax.filingsTitle') || '申报记录'} showBack />
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        className="mx-4 mt-4 rounded-lg p-5 bg-gradient-to-r from-coral/15 via-coral/5 to-transparent"
      >
        <div className="flex items-center justify-between mb-2">
          <FileText size={24} className="text-coral" />
          <button onClick={loadData} disabled={loading} className="text-caption text-accent flex items-center gap-1">
            <RefreshCw size={12} className={loading ? 'animate-spin' : ''} /> 刷新
          </button>
        </div>
        <h1 className="text-2xl font-bold text-text-primary">{t('tax.filingsTitle') || '申报记录'}</h1>
        <p className="text-[15px] text-text-secondary mt-1">
          {t('tax.filingsSubtitle') || `${rows.length} 条历史申报`}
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
        ) : rows.length === 0 ? (
          <p className="text-center text-text-muted py-12">暂无申报记录</p>
        ) : (
          rows.map((row, idx) => {
            const info = STATUS_INFO[row.status];
            const Icon = info.icon;
            return (
              <motion.div
                key={row.id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.04 }}
              >
                <Card variant="default" padding="md">
                  <div className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                      row.status === 'paid' ? 'bg-teal/15' :
                      row.status === 'overdue' ? 'bg-coral/15' : 'bg-bg-elevated'
                    }`}>
                      <Icon size={18} className={
                        row.status === 'paid' ? 'text-teal' :
                        row.status === 'overdue' ? 'text-coral' : 'text-text-muted'
                      } />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-body-sm font-medium text-text-primary">{row.period}</p>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-bg-elevated text-text-muted">
                          {t(`filing.type.${row.type}`)}
                        </span>
                      </div>
                      <p className="text-[10px] text-text-muted mt-0.5">
                        {row.submittedAt
                          ? `${t('filing.submittedAt')} ${row.submittedAt}`
                          : `${t('filing.dueAt')} ${row.dueDate}`}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-display text-body-sm text-text-primary">
                        ${row.amount.toLocaleString()}
                      </p>
                      <StatusBadge status={info.tone} size="sm">{t(info.label)}</StatusBadge>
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
