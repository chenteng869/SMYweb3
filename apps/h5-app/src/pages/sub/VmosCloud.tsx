import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Smartphone,
  Play,
  Square,
  RotateCw,
  RefreshCw,
  ExternalLink,
  Wifi,
  WifiOff,
  Activity,
  Server,
  Shield,
  Clock,
  ChevronRight,
  Loader2,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Eye,
  Target,
  TrendingUp,
  Users,
  MousePointerClick,
  ArrowRightLeft,
  Zap,
  BarChart3,
  Video,
  MessageCircle,
  Heart,
  Share2,
  Bot,
  Globe2,
  ArrowUpRight,
  ArrowDownRight,
  PlayCircle,
  PauseCircle,
  Settings2,
  AlertTriangle,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import StatusBadge from '@/components/shared/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useTranslation } from 'react-i18next';
import { h5 } from '@/lib/api';

/* ─── Types ─── */
interface VmosDevice {
  id: string;
  ip?: string;
  os?: string;
  status: 'running' | 'stopped' | 'error';
  uptime?: string;
  expire?: string;
  region?: string;
  /** 获客任务状态 */
  taskName?: string;
  taskStatus?: 'running' | 'paused' | 'idle' | 'error';
  /** 今日获客数据 */
  todayViews?: number;
  todayClicks?: number;
  todayLeads?: number;
  platform?: string;
}

interface VmosStatus {
  total: number;
  running: number;
  stopped: number;
  error: number;
  connected: boolean;
}

/** 获客概览数据 */
interface AcquisitionOverview {
  todayViews: number;
  todayClicks: number;
  todayLeads: number;
  todayConversions: number;
  conversionRate: number;
  totalDevicesActive: number;
  topPlatform: string;
  viewsTrend: 'up' | 'down' | 'stable';
  clicksTrend: 'up' | 'down' | 'stable';
}

/** 获客任务 */
interface AcquisitionTask {
  id: string;
  name: string;
  deviceId: string;
  platform: string;
  status: 'running' | 'paused' | 'stopped' | 'error';
  progress: number; // 0-100
  runTime: string;
  actionsExecuted: number;
}

/** 平台数据 */
interface PlatformData {
  name: string;
  icon: any;
  color: string;
  views: number;
  clicks: number;
  leads: number;
  conversionRate: string;
  trend: 'up' | 'down' | 'stable';
}

interface ActionLogItem {
  id: number;
  deviceId: string;
  action: string;
  success: boolean;
  time: Date;
}

/* ─── Fallback Data ─── */
const FALLBACK_DEVICES: VmosDevice[] = [
  {
    id: 'VM001',
    ip: '103.45.67.89',
    os: 'Android 13',
    status: 'running',
    uptime: '3天12时',
    expire: '2026-07-15',
    region: '香港',
    taskName: '抖音短视频矩阵引流',
    taskStatus: 'running',
    todayViews: 12840,
    todayClicks: 892,
    todayLeads: 47,
    platform: '抖音',
  },
  {
    id: 'VM002',
    ip: '103.45.67.90',
    os: 'Android 12',
    status: 'running',
    uptime: '1天05时',
    expire: '2026-06-30',
    region: '新加坡',
    taskName: '快手直播挂机互动',
    taskStatus: 'running',
    todayViews: 8620,
    todayClicks: 534,
    todayLeads: 28,
    platform: '快手',
  },
  {
    id: 'VM003',
    ip: '--',
    os: 'Android 13',
    status: 'stopped',
    uptime: '--',
    expire: '2026-08-01',
    region: '东京',
    taskName: '--',
    taskStatus: 'idle',
    todayViews: 0,
    todayClicks: 0,
    todayLeads: 0,
    platform: '--',
  },
  {
    id: 'VM004',
    ip: '103.45.67.92',
    os: 'Android 14',
    status: 'error',
    uptime: '--',
    expire: '2026-07-20',
    region: '洛杉矶',
    taskName: '视频号自动评论获客',
    taskStatus: 'error',
    todayViews: 3210,
    todayClicks: 156,
    todayLeads: 8,
    platform: '视频号',
  },
];

const FALLBACK_STATUS: VmosStatus = {
  total: 4,
  running: 2,
  stopped: 1,
  error: 1,
  connected: true,
};

const FALLBACK_ACQUISITION: AcquisitionOverview = {
  todayViews: 24670,
  todayClicks: 1582,
  todayLeads: 83,
  todayConversions: 12,
  conversionRate: 14.5,
  totalDevicesActive: 2,
  topPlatform: '抖音',
  viewsTrend: 'up',
  clicksTrend: 'up',
};

const FALLBACK_TASKS: AcquisitionTask[] = [
  { id: 'T001', name: '抖音短视频矩阵引流', deviceId: 'VM001', platform: '抖音', status: 'running', progress: 68, runTime: '3h12m', actionsExecuted: 1247 },
  { id: 'T002', name: '快手直播挂机互动', deviceId: 'VM002', platform: '快手', status: 'running', progress: 42, runTime: '1h05m', actionsExecuted: 586 },
  { id: 'T003', name: '视频号自动评论获客', deviceId: 'VM004', platform: '视频号', status: 'error', progress: 15, runTime: '0h32m', actionsExecuted: 189 },
];

const FALLBACK_PLATFORMS: PlatformData[] = [
  { name: '抖音', icon: Video, color: '#FE2C55', views: 12840, clicks: 892, leads: 47, conversionRate: '5.3%', trend: 'up' },
  { name: '快手', icon: Video, color: '#FF4906', views: 8620, clicks: 534, leads: 28, conversionRate: '5.2%', trend: 'up' },
  { name: '视频号', icon: MessageCircle, color: '#07C160', views: 3210, clicks: 156, leads: 8, conversionRate: '5.1%', trend: 'down' },
];

const ACTION_NAMES: Record<string, string> = {
  start: '启动', stop: '停止', reboot: '重启',
  startAll: '一键启动', stopAll: '一键停止', rebootAll: '批量重启',
  startTask: '启动任务', pauseTask: '暂停任务', stopTask: '停止任务',
};

const STATUS_LABEL: Record<string, string> = {
  running: '运行中', stopped: '已停止', error: '异常',
};

const TASK_STATUS_LABEL: Record<string, string> = {
  running: '执行中', paused: '已暂停', idle: '空闲', error: '异常',
};

const TASK_STATUS_COLOR: Record<string, string> = {
  running: 'bg-emerald-500/20 text-emerald-400',
  paused: 'bg-amber-500/20 text-amber-400',
  idle: 'bg-slate-500/20 text-slate-400',
  error: 'bg-red-500/20 text-red-400',
};

export default function VmosCloud() {
  const { t } = useTranslation();
  usePageTitle(t('vmos.title'));

  const [devices, setDevices] = useState<VmosDevice[]>(FALLBACK_DEVICES);
  const [status, setStatus] = useState<VmosStatus | null>(null);
  const [acquisition, setAcquisition] = useState<AcquisitionOverview | null>(null);
  const [tasks, setTasks] = useState<AcquisitionTask[]>(FALLBACK_TASKS);
  const [platforms, setPlatforms] = useState<PlatformData[]>(FALLBACK_PLATFORMS);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionLog, setActionLog] = useState<ActionLogItem[]>([]);
  const [batchLoading, setBatchLoading] = useState<string | null>(null);

  // i18n mappings for module-level constants
  const actionNames = useMemo(() => ({
    start: t('vmos.start', 'Start'),
    stop: t('vmos.stop', 'Stop'),
    reboot: t('vmos.reboot', 'Reboot'),
    startAll: t('vmos.startAll', 'Start All'),
    stopAll: t('vmos.stopAll', 'Stop All'),
    rebootAll: t('vmos.rebootAll', 'Batch Reboot'),
    startTask: t('vmos.startTask', 'Start Task'),
    pauseTask: t('vmos.pauseTask', 'Pause Task'),
    stopTask: t('vmos.stopTask', 'Stop Task'),
  }), [t]);

  const statusLabel = useMemo(() => ({
    running: t('vmos.statusRunning', 'Running'),
    stopped: t('vmos.statusStopped', 'Stopped'),
    error: t('vmos.statusError', 'Error'),
  }), [t]);

  const taskStatusLabel = useMemo(() => ({
    running: t('vmos.taskStatusRunning', 'Executing'),
    paused: t('vmos.taskStatusPaused', 'Paused'),
    idle: t('vmos.taskStatusIdle', 'Idle'),
    error: t('vmos.taskStatusError', 'Error'),
  }), [t]);

  // Tab 切换: 设备管理 | 获客数据 | 获客任务 | 平台分析
  const [activeTab, setActiveTab] = useState<'devices' | 'acquisition' | 'tasks' | 'platforms'>('acquisition');

  // 获取数据
  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // 真实存在的是设备列表 + 设备状态两个接口；获客数据/任务/平台目前没有对应的
      // 真实业务后端（AcquisitionController 是内容营销获客，跟这里的“云机批量获客任务”
      // 语义并不匹配），这三块暂时保留前端 FALLBACK 展示，标记为已知缺口，见
      // docs/H5_APP_ADMIN_ALIGNMENT_AUDIT.md
      const [deviceRes, statusRes] = await Promise.all([
        h5.vmos.devices.list().catch(() => null),
        h5.vmos.status().catch(() => null),
      ]);
      const list = (deviceRes as any)?.list || deviceRes;
      if (Array.isArray(list) && list.length > 0) setDevices(list);
      if (statusRes) setStatus(statusRes as any);
    } catch (e: any) {
      setLoadError(e?.message || '加载失败');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadData(); }, [loadData]);

  const displayStatus = status ?? FALLBACK_STATUS;
  const displayAcquisition = acquisition ?? FALLBACK_ACQUISITION;

  const formatRelativeTime = (date: Date): string => {
    const diff = Date.now() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return t('vmos.justNow', 'Just now');
    if (minutes < 60) return `${minutes} ${t('vmos.minutesAgo', 'min ago')}`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours} ${t('vmos.hoursAgo', 'hr ago')}`;
    return `${Math.floor(hours / 24)} ${t('vmos.daysAgo', 'd ago')}`;
  };

  const formatNum = (n: number): string => {
    if (n >= 10000) return `${(n / 10000).toFixed(1)}w`;
    if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
    return String(n);
  };

  // 单设备操作
  const handleAction = async (deviceId: string, action: string) => {
    try {
      const apiMap: Record<string, () => Promise<any>> = {
        start: () => h5.vmos.devices.start(deviceId),
        stop: () => h5.vmos.devices.stop(deviceId),
        reboot: () => h5.vmos.devices.reboot(deviceId),
      };
      const method = apiMap[action];
      if (method) await method();
      setActionLog((prev) => [{ id: Date.now(), deviceId, action, success: true, time: new Date() }, ...prev].slice(0, 5));
      try {
        const list: any = await h5.vmos.devices.list();
        const arr = list?.list || list;
        if (Array.isArray(arr) && arr.length > 0) setDevices(arr);
      } catch { /* silent */ }
    } catch {
      setActionLog((prev) => [{ id: Date.now(), deviceId, action, success: false, time: new Date() }, ...prev].slice(0, 5));
    }
  };

  // 批量操作 —— 后端没有 start-all/stop-all/reboot-all 端点，对当前已加载设备逐个扇出调用
  const handleBatchAction = async (action: string) => {
    setBatchLoading(action);
    setActionLog((prev) => [{ id: Date.now(), deviceId: 'ALL', action, success: true, time: new Date() }, ...prev].slice(0, 5));
    try {
      const singleMap: Record<string, (id: string) => Promise<any>> = {
        startAll: (id) => h5.vmos.devices.start(id),
        stopAll: (id) => h5.vmos.devices.stop(id),
        rebootAll: (id) => h5.vmos.devices.reboot(id),
      };
      const fn = singleMap[action];
      if (fn) {
        await Promise.all(devices.map((d) => fn(d.id).catch(() => null)));
      }
      try {
        const list: any = await h5.vmos.devices.list();
        const arr = list?.list || list;
        if (Array.isArray(arr) && arr.length > 0) setDevices(arr);
      } catch { /* silent */ }
    } catch {
      setActionLog((prev) => prev.map((item) => item.id === actionLog[0]?.id + 1 ? { ...item, success: false } : item));
    }
    setBatchLoading(null);
  };

  // 获客任务操作
  const handleTaskAction = async (taskId: string, action: string) => {
    setActionLog((prev) => [{ id: Date.now(), deviceId: taskId, action, success: true, time: new Date() }, ...prev].slice(0, 5));
  };

  /* ════════════════════════════════════════ RENDER ════════════════════════════════════════ */

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-900 to-black pb-24">
      <TopBar title={t('vmos.heroTitle', '☁️ Cloud Phone · AI Acquisition')} showBack />

      <div className="px-4 pt-4 pb-6 space-y-5">
        {/* ═══════════ HEADER / HERO SECTION ═══════════ */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-2xl p-5 relative overflow-hidden"
          style={{
            background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 40%, #312e81 100%)',
          }}
        >
          {/* 装饰背景 */}
          <div className="absolute top-0 right-0 w-[140px] h-[140px] opacity-[0.06]">
            <Smartphone size={140} className="text-white" />
          </div>

          <div className="relative">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h1 className="text-xl font-bold text-white flex items-center gap-2">
                  ☁️ {t('vmos.heroTitle', 'Cloud Phone · AI Acquisition')}
                </h1>
                <p className="text-xs text-blue-200 mt-0.5">{t('vmos.heroSubtitle', 'Automated Device Matrix · Intelligent Acquisition Engine')}</p>
              </div>
              <a
                href="https://cloud.vmoscloud.com/?channel=owlproxy"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 transition-colors text-xs text-blue-200"
              >
                {t('vmos.console', 'Console')}
                <ExternalLink size={12} />
              </a>
            </div>

            {/* 连接状态 + 今日获客摘要 */}
            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <span className={`w-2 h-2 rounded-full ${displayStatus.connected ? 'bg-emerald-400 shadow-lg shadow-emerald-400/50' : 'bg-red-400 shadow-lg shadow-red-400/50'}`} />
              <span className={`text-xs font-medium ${displayStatus.connected ? 'text-emerald-400' : 'text-red-400'}`}>
                {displayStatus.connected ? t('vmos.connected', 'Connected') : t('vmos.disconnected', 'Disconnected')}
              </span>
              <span className="text-xs text-slate-500">|</span>
              <span className="text-xs text-blue-300 font-medium">
                {t('vmos.todayViews', 'Today\'s Exposure')} <strong>{formatNum(displayAcquisition.todayViews)}</strong> · {t('vmos.leads', 'Leads')} <strong>{displayAcquisition.todayLeads}</strong> · {t('vmos.conversions', 'Conversions')} <strong>{displayAcquisition.todayConversions}</strong>
              </span>
            </div>
          </div>
        </motion.div>

        {loadError && (
          <div className="p-3 rounded-lg bg-warning/10 border border-warning/20 flex items-center gap-2">
            <AlertTriangle size={14} className="text-warning shrink-0" />
            <p className="text-caption text-warning flex-1">{loadError}，已显示离线数据</p>
            <button onClick={loadData} className="text-caption text-accent flex items-center gap-1">
              <RefreshCw size={12} /> 重试
            </button>
          </div>
        )}

        {/* ═══════════ TAB BAR ═══════════ */}
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.03 }}
          className="flex gap-1 bg-white/[0.04] rounded-xl p-1"
        >
          {[
            { key: 'acquisition' as const, label: `📊 ${t('vmos.acquisitionOverview', 'Acquisition Overview')}`, icon: BarChart3 },
            { key: 'devices' as const, label: `📱 ${t('vmos.deviceManagement', 'Device Management')}`, icon: Smartphone },
            { key: 'tasks' as const, label: `🤖 ${t('vmos.acquisitionTasks', 'Acquisition Tasks')}`, icon: Bot },
            { key: 'platforms' as const, label: `🌐 ${t('vmos.platformData', 'Platform Data')}`, icon: Globe2 },
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-1 py-2 px-2 rounded-lg text-xs font-medium transition-all flex items-center justify-center gap-1 ${
                activeTab === tab.key
                  ? 'bg-blue-500/20 text-blue-300 shadow-sm'
                  : 'text-slate-400 hover:text-slate-300'
              }`}
            >
              <tab.icon size={13} />
              {tab.label}
            </button>
          ))}
        </motion.div>

        {/* ═══════════ LOADING ═══════════ */}
        {loading && (
          <div className="flex justify-center py-12">
            <Loader2 className="animate-spin text-blue-400" size={32} />
          </div>
        )}

        {/* ═══════════ TAB: 获客总览 (默认首页) ═══════════ */}
        {!loading && activeTab === 'acquisition' && (
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

            {/* 核心指标卡 — 4列 */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: t('vmos.todayViews', 'Today\'s Exposure'), value: formatNum(displayAcquisition.todayViews), icon: Eye, color: 'text-blue-400', bgColor: 'bg-blue-500/10', trend: displayAcquisition.viewsTrend, trendVal: '+18%' },
                { label: t('vmos.clicks', 'Clicks'), value: formatNum(displayAcquisition.todayClicks), icon: MousePointerClick, color: 'text-purple-400', bgColor: 'bg-purple-500/10', trend: displayAcquisition.clicksTrend, trendVal: '+23%' },
                { label: t('vmos.leads', 'Leads'), value: String(displayAcquisition.todayLeads), icon: Target, color: 'text-emerald-400', bgColor: 'bg-emerald-500/10', trend: 'up', trendVal: '+7' },
                { label: t('vmos.conversions', 'Conversions'), value: String(displayAcquisition.todayConversions), icon: TrendingUp, color: 'text-amber-400', bgColor: 'bg-amber-500/10', trend: 'up', trendVal: '+3' },
              ].map((stat) => (
                <div key={stat.label} className={`${stat.bgColor} rounded-xl p-2.5`}>
                  <div className="flex items-center justify-between mb-1">
                    <stat.icon size={13} className={stat.color} />
                    <span className={`text-[9px] font-medium px-1.5 py-0.5 rounded-full ${stat.trend === 'up' ? 'bg-emerald-500/20 text-emerald-400' : stat.trend === 'down' ? 'bg-red-500/20 text-red-400' : 'bg-slate-500/20 text-slate-400'}`}>
                      {stat.trend === 'up' ? <ArrowUpRight size={9} /> : stat.trend === 'down' ? <ArrowDownRight size={9} /> : null} {stat.trendVal}
                    </span>
                  </div>
                  <p className={`text-base font-bold ${stat.color}`}>{stat.value}</p>
                  <p className="text-[9px] text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* 转化漏斗 */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              className="bg-white/[0.04] backdrop-blur-sm rounded-xl p-4 border border-white/[0.08]"
            >
              <h3 className="text-xs font-semibold text-slate-300 mb-3 flex items-center gap-2">
                <ArrowRightLeft size={14} className="text-blue-400" />
                {t('vmos.todayFunnel', 'Today\'s Conversion Funnel')}
              </h3>
              <div className="space-y-2.5">
                {[
                  { label: t('vmos.exposure', 'Exposure'), value: displayAcquisition.todayViews, pct: 100, color: 'from-blue-500/40 to-blue-500/10', textColor: 'text-blue-400' },
                  { label: t('vmos.clickInteraction', 'Click/Interaction'), value: displayAcquisition.todayClicks, pct: 6.4, color: 'from-purple-500/40 to-purple-500/10', textColor: 'text-purple-400' },
                  { label: t('vmos.leadCapture', 'Lead Capture'), value: displayAcquisition.todayLeads, pct: 0.34, color: 'from-emerald-500/40 to-emerald-500/10', textColor: 'text-emerald-400' },
                  { label: t('vmos.conversionDeal', 'Conversion Deal'), value: displayAcquisition.todayConversions, pct: 0.05, color: 'from-amber-500/40 to-amber-500/10', textColor: 'text-amber-400' },
                ].map((step, idx) => (
                  <div key={step.label}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] text-slate-400">{step.label}</span>
                      <span className={`text-[11px] font-bold ${step.textColor}`}>{formatNum(step.value)} <span className="font-normal text-slate-500">({step.pct}%)</span></span>
                    </div>
                    <div className="w-full h-2 bg-white/[0.05] rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${Math.max(step.pct * 3, 2)}%` }}
                        transition={{ delay: 0.15 + idx * 0.1, duration: 0.5 }}
                        className={`h-full rounded-full bg-gradient-to-r ${step.color}`}
                      />
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 pt-3 border-t border-white/[0.06] flex items-center justify-between">
                <span className="text-[10px] text-slate-500">{t('vmos.overallConversionRate', 'Overall Conversion Rate')}</span>
                <span className="text-sm font-bold text-amber-400">{displayAcquisition.conversionRate}%</span>
              </div>
            </motion.div>

            {/* 设备获客排行 (紧凑版) */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.12 }}
              className="bg-white/[0.04] backdrop-blur-sm rounded-xl p-4 border border-white/[0.08]"
            >
              <h3 className="text-xs font-semibold text-slate-300 mb-3 flex items-center gap-2">
                <Zap size={14} className="text-amber-400" />
                {t('vmos.deviceAcquisitionRanking', 'Device Acquisition Ranking')}
              </h3>
              <div className="space-y-2">
                {devices
                  .filter((d) => d.status === 'running')
                  .sort((a, b) => (b.todayViews || 0) - (a.todayViews || 0))
                  .map((device, idx) => (
                    <div key={device.id} className="flex items-center gap-3 p-2.5 rounded-lg bg-white/[0.03]">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                        idx === 0 ? 'bg-amber-500/20 text-amber-400' :
                        idx === 1 ? 'bg-slate-400/20 text-slate-300' :
                        'bg-orange-700/20 text-orange-400'
                      }`}>
                        #{idx + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-white truncate">{device.taskName || `${t('vmos.device', 'Device')} #${device.id}`}</p>
                        <p className="text-[10px] text-slate-500">{device.platform} · {device.region}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-blue-400">{formatNum(device.todayViews || 0)}</p>
                        <p className="text-[9px] text-slate-500">{t('vmos.exposure', 'Exposure')}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-emerald-400">{device.todayLeads || 0}</p>
                        <p className="text-[9px] text-slate-500">{t('vmos.leads', 'Leads')}</p>
                      </div>
                    </div>
                  ))}
              </div>
            </motion.div>

            {/* 快捷操作入口 */}
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              className="grid grid-cols-2 gap-2"
            >
              {[
                { key: 'startAll', label: t('vmos.startAllAcquisition', 'Start All Acquisition'), desc: t('vmos.startAllAcquisitionDesc', 'Start acquisition tasks on all devices'), icon: PlayCircle, color: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20' },
                { key: 'platforms', label: t('vmos.viewPlatformDetails', 'View Platform Details'), desc: t('vmos.viewPlatformDetailsDesc', 'In-depth analysis of platform data'), icon: BarChart3, color: 'text-blue-400 bg-blue-500/10 border-blue-500/20' },
                { key: 'tasks', label: t('vmos.createNewTask', 'Create New Task'), desc: t('vmos.createNewTaskDesc', 'Configure AI automation scripts'), icon: Bot, color: 'text-purple-400 bg-purple-500/10 border-purple-500/20' },
                { key: 'config', label: t('vmos.acquisitionStrategyConfig', 'Acquisition Strategy Config'), desc: t('vmos.acquisitionStrategyConfigDesc', 'Adjust target audience and scripts'), icon: Settings2, color: 'text-amber-400 bg-amber-500/10 border-amber-500/20' },
              ].map((item) => (
                <button
                  key={item.key}
                  onClick={() => item.key === 'platforms' ? setActiveTab('platforms') : item.key === 'tasks' ? setActiveTab('tasks') : handleBatchAction(item.key === 'startAll' ? 'startAll' : 'refresh')}
                  className={`p-3 rounded-xl border ${item.color.split(' ').slice(1).join(' ')} text-left hover:bg-white/[0.03] transition-all`}
                >
                  <item.icon size={18} className={`${item.color.split(' ')[0]} mb-1.5`} />
                  <p className="text-xs font-semibold text-white">{item.label}</p>
                  <p className="text-[10px] text-slate-500 mt-0.5">{item.desc}</p>
                </button>
              ))}
            </motion.div>
          </motion.section>
        )}

        {/* ═══════════ TAB: 设备管理 ═══════════ */}
        {!loading && activeTab === 'devices' && (
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">

            {/* 设备统计 */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: t('vmos.totalDevices', 'Total Devices'), value: displayStatus.total, icon: Server, color: 'text-white', bgColor: 'bg-white/[0.08]' },
                { label: t('vmos.statusRunning', 'Running'), value: displayStatus.running, icon: Play, color: 'text-emerald-400', bgColor: 'bg-emerald-500/10' },
                { label: t('vmos.statusStopped', 'Stopped'), value: displayStatus.stopped, icon: Square, color: 'text-gray-400', bgColor: 'bg-slate-500/10' },
                { label: t('vmos.statusError', 'Error'), value: displayStatus.error, icon: AlertCircle, color: 'text-red-400', bgColor: 'bg-red-500/10' },
              ].map((stat) => (
                <div key={stat.label} className={`${stat.bgColor} rounded-xl p-2.5 text-center`}>
                  <stat.icon size={14} className={`mx-auto mb-1 ${stat.color}`} />
                  <p className={`text-lg font-bold ${stat.color}`}>{stat.value}</p>
                  <p className="text-[9px] text-slate-500">{stat.label}</p>
                </div>
              ))}
            </div>

            {/* 快捷操作 */}
            <div className="flex gap-2">
              {[
                { label: t('vmos.startAll', 'Start All'), icon: Play, action: 'startAll', bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-500/30' },
                { label: t('vmos.stopAll', 'Stop All'), icon: Square, action: 'stopAll', bg: 'bg-red-500/10', text: 'text-red-400', border: 'border-red-500/30' },
                { label: t('vmos.rebootAll', 'Batch Reboot'), icon: RotateCw, action: 'rebootAll', bg: 'bg-blue-500/10', text: 'text-blue-400', border: 'border-blue-500/30' },
              ].map((btn) => (
                <motion.button key={btn.action} whileTap={{ scale: 0.95 }} onClick={() => handleBatchAction(btn.action)}
                  disabled={batchLoading !== null}
                  className={`flex-1 py-2 px-3 rounded-lg text-xs flex items-center justify-center gap-1.5 border ${btn.bg} ${btn.text} ${btn.border} disabled:opacity-50`}
                >
                  {batchLoading === btn.action ? <Loader2 size={13} className="animate-spin" /> : <btn.icon size={13} />}
                  {btn.label}
                </motion.button>
              ))}
            </div>

            {/* 设备卡片列表 */}
            <div className="space-y-3">
              {devices.map((device) => (
                <motion.div key={device.id} layout initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}
                  className="bg-white/5 backdrop-blur-sm rounded-xl p-4 border border-white/10"
                >
                  {/* 头部：名称 + 状态 + 获客任务 */}
                  <div className="flex justify-between items-start mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white">{t('vmos.device', 'Device')} #{device.id}</h3>
                      <p className="text-xs text-slate-400">{device.ip || '192.168.1.xxx'} · {device.os || 'Android 13'} · {device.region}</p>
                      {/* 获客任务标签 */}
                      {device.taskName && device.taskName !== '--' && (
                        <div className="mt-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 text-[10px]">
                          <Bot size={9} />
                          {device.taskName}
                          <span className={`ml-1 w-1.5 h-1.5 rounded-full ${
                            device.taskStatus === 'running' ? 'bg-emerald-400 animate-pulse' :
                            device.taskStatus === 'error' ? 'bg-red-400' : 'bg-slate-400'
                          }`} />
                        </div>
                      )}
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                      device.status === 'running' ? 'bg-emerald-500/20 text-emerald-400' :
                      device.status === 'stopped' ? 'bg-slate-500/20 text-slate-400' :
                      'bg-red-500/20 text-red-400'
                    }`}>
                      {statusLabel[device.status]}
                    </span>
                  </div>

                  {/* 获客数据行（仅运行中且有任务的设备显示） */}
                  {device.status === 'running' && device.todayViews !== undefined && device.todayViews > 0 && (
                    <div className="flex gap-3 text-xs mb-3 py-2 px-2.5 rounded-lg bg-purple-500/5 border border-purple-500/10">
                      <div className="flex items-center gap-1 text-blue-300">
                        <Eye size={11} /> {formatNum(device.todayViews)}
                      </div>
                      <div className="flex items-center gap-1 text-purple-300">
                        <MousePointerClick size={11} /> {device.todayClicks}
                      </div>
                      <div className="flex items-center gap-1 text-emerald-300">
                        <Target size={11} /> {device.todayLeads}
                      </div>
                      <span className="text-[10px] text-slate-500 ml-auto">{device.platform}</span>
                    </div>
                  )}

                  {/* 信息行 */}
                  <div className="flex gap-4 text-xs text-slate-400 mb-3">
                    <span className="flex items-center gap-1"><Clock size={11} />{device.uptime || '--'}</span>
                    <span className="flex items-center gap-1"><Shield size={11} />{device.expire || '--'}</span>
                  </div>

                  {/* 操作按钮 */}
                  <div className="flex gap-2">
                    <button onClick={() => handleAction(device.id, 'start')} disabled={device.status === 'running'}
                      className="flex-1 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 text-xs flex items-center justify-center gap-1 disabled:opacity-30 hover:bg-emerald-500/30">
                      <Play size={12} /> {t('vmos.start', 'Start')}
                    </button>
                    <button onClick={() => handleAction(device.id, 'stop')} disabled={device.status === 'stopped'}
                      className="flex-1 py-1.5 rounded-lg bg-red-500/20 text-red-400 text-xs flex items-center justify-center gap-1 disabled:opacity-30 hover:bg-red-500/30">
                      <Square size={12} /> {t('vmos.stop', 'Stop')}
                    </button>
                    <button onClick={() => handleAction(device.id, 'reboot')}
                      className="flex-1 py-1.5 rounded-lg bg-blue-500/20 text-blue-400 text-xs flex items-center justify-center gap-1 hover:bg-blue-500/30">
                      <RotateCw size={12} /> {t('vmos.reboot', 'Reboot')}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* ═══════════ TAB: 获客任务 ═══════════ */}
        {!loading && activeTab === 'tasks' && (
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            <div className="space-y-3">
              {tasks.map((task) => (
                <motion.div key={task.id} layout initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}
                  className="bg-white/[0.04] backdrop-blur-sm rounded-xl p-4 border border-white/[0.08]"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                        <Bot size={14} className="text-purple-400" />
                        {task.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {t('vmos.device', 'Device')} #{task.deviceId} · {task.platform} · {t('vmos.runningFor', 'Running for')} {task.runTime}
                      </p>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${TASK_STATUS_COLOR[task.status]}`}>
                      {taskStatusLabel[task.status]}
                    </span>
                  </div>

                  {/* 进度条 */}
                  <div className="mb-3">
                    <div className="flex justify-between text-[10px] text-slate-400 mb-1">
                      <span>{t('vmos.executionProgress', 'Execution Progress')}</span>
                      <span>{task.progress}% · {task.actionsExecuted.toLocaleString()} {t('vmos.actionsExecuted', 'actions')}</span>
                    </div>
                    <div className="w-full h-2 bg-white/[0.05] rounded-full overflow-hidden">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${task.progress}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-purple-500 to-blue-500"
                        transition={{ duration: 0.8 }}
                      />
                    </div>
                  </div>

                  {/* 任务操作按钮 */}
                  <div className="flex gap-2">
                    {task.status === 'running' && (
                      <button onClick={() => handleTaskAction(task.id, 'pause')}
                        className="flex-1 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 text-xs flex items-center justify-center gap-1">
                        <PauseCircle size={12} /> {t('vmos.pauseTask', 'Pause Task')}
                      </button>
                    )}
                    {(task.status === 'paused' || task.status === 'error') && (
                      <button onClick={() => handleTaskAction(task.id, 'start')}
                        className="flex-1 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 text-xs flex items-center justify-center gap-1">
                        <PlayCircle size={12} /> {t('vmos.startTask', 'Start Task')}
                      </button>
                    )}
                    <button onClick={() => handleTaskAction(task.id, 'stop')}
                      className="flex-1 py-1.5 rounded-lg bg-red-500/10 text-red-400 text-xs flex items-center justify-center gap-1">
                      <Square size={12} /> {t('vmos.stopTask', 'Stop Task')}
                    </button>
                    <button className="flex-1 py-1.5 rounded-lg bg-blue-500/10 text-blue-400 text-xs flex items-center justify-center gap-1">
                      <Settings2 size={12} /> {t('vmos.config', 'Config')}
                    </button>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* ═══════════ TAB: 平台数据 ═══════════ */}
        {!loading && activeTab === 'platforms' && (
          <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
            {platforms.map((platform) => (
              <motion.div key={platform.name} initial={{ opacity: 0, x: -15 }} animate={{ opacity: 1, x: 0 }}
                className="bg-white/[0.04] backdrop-blur-sm rounded-xl p-4 border border-white/[0.08]"
              >
                {/* 平台头部 */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ backgroundColor: `${platform.color}20` }}>
                      <platform.icon size={18} style={{ color: platform.color }} />
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-white">{platform.name}</h3>
                      <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded-full ${platform.trend === 'up' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                        {platform.trend === 'up' ? `↑ ${t('vmos.trendUp', 'Rising')}` : `↓ ${t('vmos.trendDown', 'Falling')}`}
                      </span>
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-slate-500" />
                </div>

                {/* 数据指标 */}
                <div className="grid grid-cols-4 gap-2 mb-3">
                  {[
                    { label: t('vmos.exposure', 'Exposure'), value: formatNum(platform.views), icon: Eye, color: 'text-blue-400' },
                    { label: t('vmos.clicks', 'Clicks'), value: formatNum(platform.clicks), icon: MousePointerClick, color: 'text-purple-400' },
                    { label: t('vmos.leads', 'Leads'), value: String(platform.leads), icon: Target, color: 'text-emerald-400' },
                    { label: t('vmos.conversionRate', 'Conversion Rate'), value: platform.conversionRate, icon: TrendingUp, color: 'text-amber-400' },
                  ].map((m) => (
                    <div key={m.label} className="text-center py-1.5 rounded-lg bg-white/[0.03]">
                      <m.icon size={11} className={`mx-auto mb-0.5 ${m.color}`} />
                      <p className={`text-xs font-bold ${m.color}`}>{m.value}</p>
                      <p className="text-[8px] text-slate-600">{m.label}</p>
                    </div>
                  ))}
                </div>

                {/* 互动明细 */}
                <div className="flex gap-3 text-[10px] text-slate-400">
                  <span className="flex items-center gap-1"><Heart size={10} /> {t('vmos.likes', 'Likes')} 2.3k</span>
                  <span className="flex items-center gap-1"><MessageCircle size={10} /> {t('vmos.comments', 'Comments')} 386</span>
                  <span className="flex items-center gap-1"><Share2 size={10} /> {t('vmos.shares', 'Shares')} 127</span>
                </div>
              </motion.div>
            ))}

            {/* 汇总提示 */}
            <div className="text-center py-3">
              <p className="text-[11px] text-slate-500">{t('vmos.morePlatformData', 'For more platform data and analysis reports, visit')} <span className="text-blue-400">{t('vmos.desktopDashboard', 'Desktop Dashboard')}</span> {t('vmos.toView', 'to view')}</p>
            </div>
          </motion.section>
        )}

        {/* ═══════════ ACTION LOG ═══════════ */}
        {actionLog.length > 0 && (
          <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }}>
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-slate-300 flex items-center gap-2">
                <Clock size={14} className="text-slate-500" /> {t('vmos.actionLog', 'Action Log')}
              </h2>
              <span className="text-[10px] text-slate-500">{actionLog.length} {t('vmos.items', 'items')}</span>
            </div>
            <div className="space-y-1.5">
              {actionLog.map((log) => (
                <motion.div key={log.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
                  className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/[0.03] border border-white/[0.05]"
                >
                  {log.success ? <CheckCircle2 size={13} className="text-emerald-400 shrink-0" /> : <XCircle size={13} className="text-red-400 shrink-0" />}
                  <span className="text-xs text-slate-300 flex-1 truncate">
                    {log.deviceId.startsWith('T') ? `${t('vmos.task', 'Task')}#${log.deviceId}` : `${t('vmos.device', 'Device')}#${log.deviceId}`} {actionNames[log.action] || log.action}{log.success ? t('vmos.success', 'Success') : t('vmos.failed', 'Failed')}
                  </span>
                  <span className="text-[10px] text-slate-600 shrink-0">{formatRelativeTime(log.time)}</span>
                </motion.div>
              ))}
            </div>
          </motion.section>
        )}

        {/* Empty state */}
        {!loading && devices.length === 0 && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-12">
            <Smartphone size={40} className="text-slate-600 mx-auto mb-3" />
            <p className="text-sm text-slate-500">{t('vmos.noDevices', 'No cloud phone devices')}</p>
            <p className="text-xs text-slate-600 mt-1">{t('vmos.noDevicesDesc', 'Add devices to start AI-powered acquisition')}</p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
