import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Award,
  Star,
  Lock,
  CheckCircle,
  Clock,
  Zap,
  ChevronRight,
  TrendingUp,
  Users,
  PenTool,
  MessageSquare,
  ShieldCheck,
  Truck,
  BarChart3,
  Megaphone,
  Shield,
  Crown,
  Gem,
  ArrowRight,
  Smartphone,
  Coins,
  Gift,
  Headphones,
  Percent,
  CircleDot,
  History,
} from 'lucide-react';

/* ─── API stub (replace with real api.dlc.* calls) ─── */
const api = {
  dlc: {
    profile: () =>
      Promise.resolve({
        level: 3,
        levelName: '白银创业者',
        currentXp: 2450,
        nextLevelXp: 3000,
        points: 12800,
      }),
    privileges: () => Promise.resolve(null),
    tasks: () => Promise.resolve(null),
    transactions: () => Promise.resolve(null),
  },
};

/* ─── DLC Level Config (Lv.1 – Lv.10) ─── */
const DLC_LEVELS = [
  { level: 1, name: '新手入门', color: '#9CA3AF', xpRequired: 0 },
  { level: 2, name: '青铜探索者', color: '#CD7F32', xpRequired: 500 },
  { level: 3, name: '白银创业者', color: '#C0C0C0', xpRequired: 1500 },
  { level: 4, name: '黄金精英', color: '#FFD700', xpRequired: 3000 },
  { level: 5, name: '铂金领袖', color: '#E5E4E2', xpRequired: 5000 },
  { level: 6, name: '钻石经理', color: '#B9F2FF', xpRequired: 8000 },
  { level: 7, name: '星耀总监', color: '#A78BFA', xpRequired: 12000 },
  { level: 8, name: '皇冠高管', color: '#EC4899', xpRequired: 18000 },
  { level: 9, name: '传奇合伙人', color: '#F59E0B', xpRequired: 25000 },
  { level: 10, name: '至尊创始人', color: '#EF4444', xpRequired: 35000 },
];

/* ─── Privilege data ─── */
interface Privilege {
  id: string;
  name: string;
  value: string;
  icon: React.ComponentType<{ size?: number; className?: string; strokeWidth?: number }>;
  unlocked: boolean;
}

const MOCK_PRIVILEGES: Privilege[] = [
  { id: 'p1', name: '云手机设备上限', value: '5 台', icon: Smartphone, unlocked: true },
  { id: 'p2', name: 'AI Tokens 日额度', value: '1,000 /天', icon: Zap, unlocked: true },
  { id: 'p3', name: '手续费折扣', value: '95%', icon: Percent, unlocked: true },
  { id: 'p4', name: '专属客服', value: '已开通', icon: Headphones, unlocked: true },
  { id: 'p5', name: '文档 AI 生成次数', value: '20 次/月', icon: PenTool, unlocked: true },
  { id: 'p6', name: '跨境物流优先', value: '已解锁', icon: Truck, unlocked: false },
  { id: 'p7', name: '高级数据分析', value: '已解锁', icon: BarChart3, unlocked: false },
  { id: 'p8', name: '多账号管理上限', value: '10 个', icon: Users, unlocked: false },
];

/* ─── Upgrade Tasks ─── */
interface UpgradeTask {
  id: string;
  title: string;
  description: string;
  rewardXp: number;
  completed: number;
  total: number;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const MOCK_TASKS: UpgradeTask[] = [
  {
    id: 't1',
    title: '完成每日签到',
    description: '连续签到可获得额外经验值奖励',
    rewardXp: 50,
    completed: 1,
    total: 1,
    icon: CircleDot,
  },
  {
    id: 't2',
    title: '完成 3 笔跨境交易',
    description: '通过平台完成任意金额的跨境交易',
    rewardXp: 200,
    completed: 2,
    total: 3,
    icon: TrendingUp,
  },
  {
    id: 't3',
    title: '邀请 1 位好友注册',
    description: '邀请好友成功注册并完成实名认证',
    rewardXp: 300,
    completed: 0,
    total: 1,
    icon: Users,
  },
  {
    id: 't4',
    title: '发布 1 条自媒体内容',
    description: '通过平台发布至少一条自媒体推广内容',
    rewardXp: 100,
    completed: 1,
    total: 1,
    icon: PenTool,
  },
  {
    id: 't5',
    title: '使用 AI 对话 10 次',
    description: '在 AI 助手中累计对话达到 10 次',
    rewardXp: 80,
    completed: 0,
    total: 1,
    icon: MessageSquare,
  },
];

/* ─── Transaction History ─── */
interface XpTransaction {
  id: string;
  amount: number;
  description: string;
  timestamp: string;
  type: 'earn' | 'spend';
}

const MOCK_TRANSACTIONS: XpTransaction[] = [
  { id: 'tx1', amount: 50, description: '完成每日签到', timestamp: '2026-06-17 08:30', type: 'earn' },
  { id: 'tx2', amount: -100, description: '使用 AI 对话消耗', timestamp: '2026-06-16 22:15', type: 'spend' },
  { id: 'tx3', amount: 200, description: '完成跨境交易奖励', timestamp: '2026-06-16 14:00', type: 'earn' },
  { id: 'tx4', amount: 30, description: '浏览任务奖励', timestamp: '2026-06-15 18:45', type: 'earn' },
  { id: 'tx5', amount: -50, description: '兑换优惠券', timestamp: '2026-06-15 10:20', type: 'spend' },
  { id: 'tx6', amount: 100, description: '发布自媒体内容奖励', timestamp: '2026-06-14 16:30', type: 'earn' },
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: { opacity: 1, transition: { staggerChildren: 0.05 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const } },
};

export default function DlcLevel() {
  const [profile, setProfile] = useState<{
    level: number;
    levelName: string;
    currentXp: number;
    nextLevelXp: number;
    points: number;
  } | null>(null);
  const [privileges, setPrivileges] = useState<Privilege[] | null>(null);
  const [tasks, setTasks] = useState<UpgradeTask[] | null>(null);
  const [transactions, setTransactions] = useState<XpTransaction[] | null>(null);
  const [showTxHistory, setShowTxHistory] = useState(false);
  const [selectedPreviewLevel, setSelectedPreviewLevel] = useState<number | null>(null);

  useEffect(() => {
    api.dlc
      .profile()
      .then((data) => setProfile(data))
      .catch(() => setProfile(null));
    api.dlc
      .privileges()
      .then((data) => {
        if (Array.isArray(data)) setPrivileges(data);
      })
      .catch(() => setPrivileges(null));
    api.dlc
      .tasks()
      .then((data) => {
        if (Array.isArray(data)) setTasks(data);
      })
      .catch(() => setTasks(null));
    api.dlc
      .transactions()
      .then((data) => {
        if (Array.isArray(data)) setTransactions(data);
      })
      .catch(() => setTransactions(null));
  }, []);

  // Fallback mock data
  const currentLevel = profile?.level ?? 3;
  const levelName = profile?.levelName ?? '白银创业者';
  const currentXp = profile?.currentXp ?? 2450;
  const nextLevelXp = profile?.nextLevelXp ?? 3000;
  const pointsBalance = profile?.points ?? 12800;
  const progressPercent = Math.min((currentXp / nextLevelXp) * 100, 100);
  const levelColor = DLC_LEVELS.find((l) => l.level === currentLevel)?.color ?? '#C0C0C0';
  const nextLevelData = DLC_LEVELS.find((l) => l.level === currentLevel + 1);
  const privilegeList = privileges ?? MOCK_PRIVILEGES;
  const taskList = tasks ?? MOCK_TASKS;
  const txList = transactions ?? MOCK_TRANSACTIONS;

  return (
    <div className="min-h-screen bg-white">
      {/* Page Header */}
      <div className="bg-gradient-to-r from-blue-50 to-blue-100/60 border-b border-blue-100">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center">
              <Award size={22} className="text-[#3B82F6]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">DLC 等级体系</h1>
              <p className="text-sm text-gray-500">查看您的等级权益、升级任务与成长轨迹</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        {/* ═══════════ LEVEL HERO CARD ═══════════ */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="relative rounded-2xl p-8 overflow-hidden bg-gradient-to-br from-gray-50 via-white to-blue-50/40 border border-gray-200/80 shadow-sm"
        >
          {/* Decorative glow */}
          <motion.div
            className="absolute top-[-60px] right-[-30px] w-[200px] h-[200px] rounded-full pointer-events-none"
            style={{
              background: `radial-gradient(circle, ${levelColor}15 0%, transparent 70%)`,
            }}
            animate={{ scale: [1, 1.15, 1], opacity: [0.5, 0.8, 0.5] }}
            transition={{ duration: 4, repeat: Infinity }}
          />

          <div className="relative flex flex-col md:flex-row items-center gap-8">
            {/* Circular Level Badge */}
            <motion.div
              initial={{ scale: 0.6, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 200, damping: 18 }}
              className="relative shrink-0"
            >
              <div
                className="w-36 h-36 rounded-full flex flex-col items-center justify-center relative"
                style={{
                  background: `conic-gradient(${levelColor} ${progressPercent}%, #E5E7EB ${progressPercent}% 100%)`,
                  padding: '4px',
                }}
              >
                <div className="w-full h-full rounded-full bg-white flex flex-col items-center justify-center">
                  <span
                    className="text-4xl font-black tracking-tight"
                    style={{ color: levelColor }}
                  >
                    Lv.{currentLevel}
                  </span>
                  <span
                    className="text-sm font-semibold mt-0.5"
                    style={{ color: levelColor }}
                  >
                    {levelName}
                  </span>
                </div>
              </div>
              {/* Pulse ring */}
              <motion.div
                className="absolute inset-0 rounded-full"
                style={{ border: `2px solid ${levelColor}40` }}
                animate={{ scale: [1, 1.25, 1], opacity: [0.4, 0, 0.4] }}
                transition={{ duration: 2.5, repeat: Infinity }}
              />
            </motion.div>

            {/* Level Info */}
            <div className="flex-1 space-y-4 w-full">
              <div>
                <h2 className="text-2xl font-bold text-gray-900">{levelName}</h2>
                <p className="text-sm text-gray-500 mt-1">
                  当前经验值 <span className="font-semibold text-gray-700">{currentXp.toLocaleString()}</span> /{' '}
                  <span className="font-semibold text-gray-700">{nextLevelXp.toLocaleString()}</span>
                </p>
              </div>

              {/* XP Progress Bar */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-gray-500">
                    距离 Lv.{nextLevelData?.level}{' '}
                    <span className="font-medium text-gray-700">{nextLevelData?.name}</span> 还差{' '}
                    <span className="font-semibold text-[#3B82F6]">
                      {(nextLevelXp - currentXp).toLocaleString()} XP
                    </span>
                  </span>
                  <span className="text-xs font-bold" style={{ color: levelColor }}>
                    {progressPercent.toFixed(1)}%
                  </span>
                </div>
                <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
                  <motion.div
                    className="h-full rounded-full"
                    style={{
                      background: `linear-gradient(90deg, ${levelColor}, #3B82F6)`,
                    }}
                    initial={{ width: 0 }}
                    animate={{ width: `${progressPercent}%` }}
                    transition={{ duration: 1.2, ease: [0.16, 1, 0.3, 1] }}
                  />
                </div>
              </div>

              {/* Points Balance & Weight Row */}
              <div className="flex flex-wrap gap-3">
                <div className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-50 border border-amber-200/60">
                  <Coins size={16} className="text-amber-600" />
                  <span className="text-sm font-medium text-amber-700">积分余额</span>
                  <span className="text-sm font-bold text-amber-800">{pointsBalance.toLocaleString()}</span>
                </div>
                <div
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200/60"
                  style={{ backgroundColor: `${levelColor}10` }}
                >
                  <Zap size={16} style={{ color: levelColor }} />
                  <span className="text-sm font-medium" style={{ color: levelColor }}>
                    DVSF 分红权重: {(currentLevel * 0.5).toFixed(1)}x
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.div>

        {/* ═══════════ PRIVILEGES GRID ═══════════ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <ShieldCheck size={18} className="text-[#3B82F6]" />
            <h2 className="text-lg font-bold text-gray-900">等级特权</h2>
            <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-[#3B82F6] font-medium">
              Lv.{currentLevel}
            </span>
          </div>

          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
          >
            {privilegeList.map((priv) => (
              <motion.div key={priv.id} variants={itemVariants}>
                <div
                  className={`rounded-xl p-4 border transition-all hover:shadow-md ${
                    priv.unlocked
                      ? 'bg-white border-gray-200 shadow-sm'
                      : 'bg-gray-50 border-gray-100 opacity-70'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${
                        priv.unlocked ? 'bg-blue-50' : 'bg-gray-100'
                      }`}
                    >
                      {priv.unlocked ? (
                        <priv.icon size={18} className="text-[#3B82F6]" strokeWidth={1.8} />
                      ) : (
                        <Lock size={16} className="text-gray-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          priv.unlocked ? 'text-gray-900' : 'text-gray-400'
                        }`}
                      >
                        {priv.name}
                      </p>
                      <p
                        className={`text-xs mt-0.5 ${
                          priv.unlocked ? 'text-gray-500' : 'text-gray-400'
                        }`}
                      >
                        {priv.value}
                      </p>
                    </div>
                    {priv.unlocked ? (
                      <CheckCircle size={18} className="text-emerald-500 shrink-0" />
                    ) : (
                      <Lock size={14} className="text-gray-300 shrink-0" />
                    )}
                  </div>
                </div>
              </motion.div>
            ))}
          </motion.div>
        </motion.section>

        {/* ═══════════ UPGRADE TASKS ═══════════ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <TrendingUp size={18} className="text-emerald-500" />
            <h2 className="text-lg font-bold text-gray-900">升级任务</h2>
            <span className="text-xs text-gray-400">
              完成 {taskList.filter((t) => t.completed === t.total).length}/{taskList.length}
            </span>
          </div>

          <div className="space-y-3">
            {taskList.map((task, i) => {
              const isDone = task.completed >= task.total;
              const pct = (task.completed / task.total) * 100;
              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -16 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.3 + i * 0.06 }}
                  whileHover={{ scale: 1.005 }}
                  className={`rounded-xl p-4 border transition-all ${
                    isDone
                      ? 'bg-emerald-50/50 border-emerald-200/60'
                      : 'bg-white border-gray-200 shadow-sm hover:shadow'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div
                      className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                        isDone ? 'bg-emerald-100' : 'bg-blue-50'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle size={20} className="text-emerald-500" />
                      ) : (
                        <task.icon size={20} className="text-[#3B82F6]" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-medium text-gray-900">{task.title}</p>
                        {isDone && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium">
                            已完成
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">{task.description}</p>
                      {!isDone && (
                        <div className="flex items-center gap-3 mt-2.5">
                          <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden max-w-[240px]">
                            <motion.div
                              className="h-full rounded-full bg-[#3B82F6]"
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              transition={{ duration: 0.8, ease: 'easeOut' }}
                            />
                          </div>
                          <span className="text-xs text-gray-400 shrink-0">
                            {task.completed}/{task.total}
                          </span>
                        </div>
                      )}
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-sm font-bold text-amber-600">+{task.rewardXp}</span>
                      <p className="text-[10px] text-gray-400 mt-0.5">XP</p>
                    </div>
                    {!isDone && (
                      <button className="shrink-0 ml-2 px-3 py-1.5 rounded-lg bg-[#3B82F6] text-white text-xs font-medium hover:bg-[#2563EB] transition-colors active:scale-95">
                        去完成
                      </button>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </motion.section>

        {/* ═══════════ TRANSACTION HISTORY (Collapsible) ═══════════ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          <button
            onClick={() => setShowTxHistory(!showTxHistory)}
            className="flex items-center gap-2 mb-3 group"
          >
            <History size={18} className="text-gray-500" />
            <h2 className="text-lg font-bold text-gray-900">积分变动记录</h2>
            <motion.span
              animate={{ rotate: showTxHistory ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600" />
            </motion.span>
          </button>

          <AnimatePresence>
            {showTxHistory && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.3 }}
                className="overflow-hidden"
              >
                <div className="rounded-xl border border-gray-200 bg-white divide-y divide-gray-100">
                  {txList.map((tx) => (
                    <div key={tx.id} className="flex items-center justify-between px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                            tx.type === 'earn' ? 'bg-emerald-50' : 'bg-red-50'
                          }`}
                        >
                          {tx.type === 'earn' ? (
                            <Gift size={14} className="text-emerald-500" />
                          ) : (
                            <Coins size={14} className="text-red-500" />
                          )}
                        </div>
                        <div>
                          <p className="text-sm text-gray-900">{tx.description}</p>
                          <p className="text-xs text-gray-400">{tx.timestamp}</p>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-semibold ${
                          tx.type === 'earn' ? 'text-emerald-600' : 'text-red-500'
                        }`}
                      >
                        {tx.amount > 0 ? '+' : ''}
                        {tx.amount}
                      </span>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>

        {/* ═══════════ LEVEL PREVIEW STRIP ═══════════ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
        >
          <div className="flex items-center gap-2 mb-4">
            <Crown size={18} className="text-amber-500" />
            <h2 className="text-lg font-bold text-gray-900">等级预览</h2>
          </div>

          <div className="overflow-x-auto pb-2 scrollbar-thin">
            <div className="flex gap-3 min-w-max">
              {DLC_LEVELS.map((lvl) => {
                const isCurrent = lvl.level === currentLevel;
                const isSelected = selectedPreviewLevel === lvl.level;
                return (
                  <motion.button
                    key={lvl.level}
                    whileHover={{ scale: 1.04 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() =>
                      setSelectedPreviewLevel(isSelected ? null : lvl.level)
                    }
                    className={`relative shrink-0 w-[140px] rounded-xl p-4 border text-left transition-all ${
                      isCurrent
                        ? 'border-[#3B82F6] bg-blue-50/60 shadow-md ring-2 ring-[#3B82F6]/20'
                        : isSelected
                        ? 'border-gray-300 bg-gray-50 shadow-sm'
                        : 'border-gray-200 bg-white hover:border-gray-300 hover:shadow-sm'
                    }`}
                  >
                    {isCurrent && (
                      <motion.div
                        layoutId="currentLevelIndicator"
                        className="absolute -top-2 left-1/2 -translate-x-1/2 px-2.5 py-0.5 rounded-full bg-[#3B82F6] text-white text-[10px] font-bold"
                        transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                      >
                        当前等级
                      </motion.div>
                    )}

                    <div className="flex items-center gap-2 mb-2">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold"
                        style={{
                          backgroundColor: `${lvl.color}18`,
                          color: lvl.color,
                        }}
                      >
                        {lvl.level}
                      </div>
                      <Star
                        size={14}
                        style={{ color: lvl.color }}
                        fill={isCurrent || isSelected ? lvl.color : 'none'}
                        fillOpacity={isCurrent || isSelected ? 0.2 : 0}
                      />
                    </div>

                    <p
                      className={`text-sm font-semibold truncate ${
                        isCurrent ? 'text-gray-900' : 'text-gray-700'
                      }`}
                    >
                      {lvl.name}
                    </p>
                    <p className="text-[11px] text-gray-400 mt-0.5">
                      {lvl.xpRequired === 0 ? '初始等级' : `${lvl.xpRequired.toLocaleString()} XP`}
                    </p>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Selected level detail popover */}
          <AnimatePresence>
            {selectedPreviewLevel !== null && (
              <motion.div
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-5"
              >
                {(() => {
                  const lvl = DLC_LEVELS.find(
                    (l) => l.level === selectedPreviewLevel
                  )!;
                  return (
                    <div className="flex items-start gap-4">
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-lg font-black shrink-0"
                        style={{
                          backgroundColor: `${lvl.color}18`,
                          color: lvl.color,
                        }}
                      >
                        Lv.{lvl.level}
                      </div>
                      <div>
                        <h3
                          className="text-base font-bold"
                          style={{ color: lvl.color }}
                        >
                          {lvl.name}
                        </h3>
                        <p className="text-sm text-gray-500 mt-1">
                          {selectedPreviewLevel <= currentLevel
                            ? '您已达到此等级，可享受以下全部特权'
                            : `还需 ${(lvl.xpRequired - currentXp).toLocaleString()} XP 即可解锁此等级`}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-3">
                          {[
                            '云手机设备',
                            'AI Token 额度',
                            '手续费折扣',
                            '专属客服',
                            '文档生成',
                          ].map((priv, idx) => (
                            <span
                              key={idx}
                              className="text-xs px-2.5 py-1 rounded-full bg-white border border-gray-200 text-gray-600"
                            >
                              {priv}
                            </span>
                          ))}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.section>
      </div>
    </div>
  );
}
