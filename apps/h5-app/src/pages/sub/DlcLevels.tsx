import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { Award, TrendingUp, Zap } from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import { usePageTitle } from '@/hooks/usePageTitle';
import { formatNumber } from '@/lib/utils';

const DLC_LEVELS_FULL = [
  { level: 1, name: '见习', color: '#8B7355', minDvc: 0, maxDvc: 499, weight: 1.0, agents: 1 },
  { level: 2, name: '助理', color: '#CD7F32', minDvc: 500, maxDvc: 1999, weight: 1.2, agents: 2 },
  { level: 3, name: '专员', color: '#C0C0C0', minDvc: 2000, maxDvc: 4999, weight: 1.5, agents: 3 },
  { level: 4, name: '主管', color: '#FFD700', minDvc: 5000, maxDvc: 9999, weight: 1.8, agents: 4 },
  { level: 5, name: '经理', color: '#00D4AA', minDvc: 10000, maxDvc: 19999, weight: 2.0, agents: 5 },
  { level: 6, name: '大师', color: '#F6A623', minDvc: 20000, maxDvc: 49999, weight: 2.5, agents: 6 },
  { level: 7, name: '领袖', color: '#A78BFA', minDvc: 50000, maxDvc: 99999, weight: 3.0, agents: 8 },
  { level: 8, name: '宗师', color: '#EC4899', minDvc: 100000, maxDvc: 499999, weight: 4.0, agents: 9 },
  { level: 9, name: '传奇', color: '#CE1126', minDvc: 500000, maxDvc: 999999999, weight: 5.0, agents: 10 },
];

const CURRENT_LEVEL = 6;
const CURRENT_DVC = 12580;
const CURRENT_LEVEL_DATA = DLC_LEVELS_FULL.find((l) => l.level === CURRENT_LEVEL)!;
const NEXT_LEVEL_DATA = DLC_LEVELS_FULL.find((l) => l.level === CURRENT_LEVEL + 1)!;
const PROGRESS =
  ((CURRENT_DVC - CURRENT_LEVEL_DATA.minDvc) /
    (CURRENT_LEVEL_DATA.maxDvc - CURRENT_LEVEL_DATA.minDvc)) *
  100;

export default function DlcLevels() {
  const { t } = useTranslation();
  usePageTitle(t('dlc.title') || 'DLC 等级');

  return (
    <div className="min-h-screen pb-8">
      <TopBar title={t('dlc.titlePrivileges') || 'DLC 等级'} showBack />

      <div className="px-4 pt-4 pb-6 space-y-5">
        {/* LEVEL HERO */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="relative rounded-2xl p-6 overflow-hidden"
          style={{
            background: `linear-gradient(135deg, ${CURRENT_LEVEL_DATA.color}18 0%, rgba(246,166,35,0.08) 50%, transparent 100%)`,
            border: `1px solid ${CURRENT_LEVEL_DATA.color}30`,
          }}
        >
          <motion.div
            className="absolute top-[-50%] left-1/2 -translate-x-1/2 w-[200px] h-[200px] rounded-full pointer-events-none"
            style={{
              background: `radial-gradient(circle, ${CURRENT_LEVEL_DATA.color}30 0%, transparent 70%)`,
            }}
            animate={{ scale: [1, 1.2, 1], opacity: [0.5, 0.8, 0.5] }}
            transition={{ duration: 3, repeat: Infinity }}
          />

          <div className="relative text-center">
            <motion.div
              initial={{ scale: 0.5, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200 }}
              className="w-24 h-24 rounded-full mx-auto mb-4 flex items-center justify-center relative"
              style={{
                background: `linear-gradient(135deg, ${CURRENT_LEVEL_DATA.color}40, ${CURRENT_LEVEL_DATA.color}15)`,
                border: `3px solid ${CURRENT_LEVEL_DATA.color}`,
                boxShadow: `0 0 30px ${CURRENT_LEVEL_DATA.color}40`,
              }}
            >
              <div>
                <p className="text-[28px] font-display font-bold" style={{ color: CURRENT_LEVEL_DATA.color }}>
                  L{CURRENT_LEVEL}
                </p>
                <p className="text-[10px] font-medium" style={{ color: CURRENT_LEVEL_DATA.color }}>
                  {CURRENT_LEVEL_DATA.name}
                </p>
              </div>
              <motion.div
                className="absolute inset-0 rounded-full"
                style={{ border: `2px solid ${CURRENT_LEVEL_DATA.color}` }}
                animate={{ scale: [1, 1.4, 1], opacity: [0.4, 0, 0.4] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
            </motion.div>

            <h2 className="text-h2 text-text-primary font-semibold">
              {CURRENT_LEVEL_DATA.name}大师
            </h2>
            <p className="text-body-sm text-text-secondary mt-1">
              {formatNumber(CURRENT_DVC)} / {formatNumber(CURRENT_LEVEL_DATA.maxDvc)} DVC
            </p>

            <div className="mt-4">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-caption text-text-muted">
                  距L{NEXT_LEVEL_DATA.level}还差 {formatNumber(NEXT_LEVEL_DATA.minDvc - CURRENT_DVC)} DVC
                </span>
                <span className="text-caption font-medium" style={{ color: CURRENT_LEVEL_DATA.color }}>
                  {Math.min(PROGRESS, 100).toFixed(1)}%
                </span>
              </div>
              <div className="h-2.5 bg-bg-elevated rounded-full overflow-hidden">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${CURRENT_LEVEL_DATA.color}, #F6A623)`,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.min(PROGRESS, 100)}%` }}
                  transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
            </div>

            <div className="mt-4 inline-flex items-center gap-2 px-4 py-1.5 rounded-full"
              style={{ backgroundColor: `${CURRENT_LEVEL_DATA.color}20` }}>
              <Zap size={14} style={{ color: CURRENT_LEVEL_DATA.color }} />
              <span className="text-caption font-medium" style={{ color: CURRENT_LEVEL_DATA.color }}>
                DVSF 分红权重: {CURRENT_LEVEL_DATA.weight}x
              </span>
            </div>
          </div>
        </motion.div>

        {/* LEVEL COMPARISON TABLE */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp size={16} className="text-teal" />
            <h2 className="text-body font-semibold text-text-primary">全等级对照</h2>
          </div>
          <div className="bg-bg-card border border-white/[0.08] rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead>
                  <tr className="border-b border-white/[0.08]">
                    <th className="px-3 py-2.5 text-[10px] text-text-muted font-medium">等级</th>
                    <th className="px-3 py-2.5 text-[10px] text-text-muted font-medium">升级条件</th>
                    <th className="px-3 py-2.5 text-[10px] text-text-muted font-medium">DVSF 权重</th>
                    <th className="px-3 py-2.5 text-[10px] text-text-muted font-medium">Agent 数</th>
                  </tr>
                </thead>
                <tbody>
                  {DLC_LEVELS_FULL.map((lvl) => {
                    const isCurrent = lvl.level === CURRENT_LEVEL;
                    return (
                      <motion.tr
                        key={lvl.level}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: lvl.level * 0.04 }}
                        className={`border-b border-white/[0.04] ${isCurrent ? 'bg-accent/5' : ''}`}
                      >
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-1.5">
                            <div
                              className="w-5 h-5 rounded-full flex items-center justify-center text-[8px] font-bold"
                              style={{ backgroundColor: `${lvl.color}25`, color: lvl.color }}
                            >
                              {lvl.level}
                            </div>
                            <span className={`text-body-sm ${isCurrent ? 'font-semibold text-text-primary' : 'text-text-secondary'}`}>
                              {lvl.name}
                            </span>
                            {isCurrent && (
                              <span className="text-[8px] px-1 py-0.5 rounded bg-accent/20 text-accent font-medium">
                                当前
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 text-caption text-text-muted">
                          {formatNumber(lvl.minDvc)} DVC
                        </td>
                        <td className="px-3 py-2.5">
                          <span className="text-caption font-medium" style={{ color: lvl.color }}>
                            {lvl.weight}x
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-caption text-text-muted">{lvl.agents} 个</td>
                      </motion.tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
