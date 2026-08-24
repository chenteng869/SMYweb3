import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Radio,
  Square,
  PlayCircle,
  Users,
  Clock,
  Copy,
  Check,
  ChevronDown,
  ChevronUp,
  Video,
  ExternalLink,
  Eye,
  Settings2,
  CircleDot,
  StopCircle,
  Send,
  Info,
} from 'lucide-react';
import usePageTitle from '@/hooks/usePageTitle';
import api from '@/lib/api';

// ============================
// Types
// ============================
type LiveStatus = 'live' | 'ended';
type Platform = 'douyin' | 'kuaishou' | 'shipinhao';

interface LiveRoom {
  id: string;
  roomId: string;
  title: string;
  platform: Platform;
  status: LiveStatus;
  duration: string;
  viewers: number;
  maxViewers: number;
  startedAt: string;
}

interface ActiveStream {
  roomId: string;
  title: string;
  platform: Platform;
  viewerCount: number;
  durationSeconds: number;
  streamUrl: string;
  streamKey: string;
}

interface LiveStats {
  totalSessions: number;
  totalViews: number;
  longestSession: string;
}

const PLATFORM_LABELS: Record<Platform, string> = {
  douyin: '抖音',
  kuaishou: '快手',
  shipinhao: '视频号',
};

const PLATFORM_COLORS: Record<Platform, string> = {
  douyin: 'bg-black text-white',
  kuaishou: 'bg-orange-500 text-white',
  shipinhao: 'bg-green-600 text-white',
};

// ============================
// Mock Data
// ============================

const MOCK_ACTIVE_STREAM: ActiveStream = {
  roomId: 'LIVE-20260617-001',
  title: 'WOPC 新功能发布直播',
  platform: 'douyin',
  viewerCount: 1286,
  durationSeconds: 3600 + 23 * 60 + 45,
  streamUrl: 'rtmp://push.douyin.com/live/',
  streamKey: 'wopc_live_7f3a9c2d_xxxxxx',
};

const MOCK_ROOMS: LiveRoom[] = [
  { id: '1', roomId: 'LIVE-20260615-001', title: '创业经验分享会', platform: 'kuaishou', status: 'ended', duration: '02:34:12', viewers: 3520, maxViewers: 4200, startedAt: '2026-06-15 19:00' },
  { id: '2', roomId: 'LIVE-20260614-001', title: '产品 Q&A 直播答疑', platform: 'shipinhao', status: 'ended', duration: '01:15:33', viewers: 1890, maxViewers: 2100, startedAt: '2026-06-14 20:00' },
];

const MOCK_STATS: LiveStats = {
  totalSessions: 18,
  totalViews: 45890,
  longestSession: '04:22:18',
};

// ============================
// Helpers
// ============================

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

function useTimer(isRunning: boolean) {
  const [seconds, setSeconds] = useState(0);
  const savedRef = useRef<number>(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isRunning) {
      setSeconds(MOCK_ACTIVE_STREAM.durationSeconds);
      intervalRef.current = setInterval(() => {
        setSeconds((prev) => prev + 1);
      }, 1000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  return seconds;
}

// ============================
// Main Component
// ============================

export default function LiveStream() {
  usePageTitle();

  const [hasActiveStream] = useState(true); // Mock: has an active stream
  const [rooms, setRooms] = useState<LiveRoom[]>(MOCK_ROOMS);
  const [stats, setStats] = useState<LiveStats>(MOCK_STATS);
  const [loading, setLoading] = useState(true);

  // New stream form state
  const [streamTitle, setStreamTitle] = useState('');
  const [selectedPlatform, setSelectedPlatform] = useState<Platform>('douyin');
  const [showObsInstructions, setShowObsInstructions] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  // Timer for active stream
  const liveDuration = useTimer(hasActiveStream);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await Promise.allSettled([api.live.list()]);
      if (res[0].status === 'fulfilled') {
        setRooms(res[0].value.data ?? MOCK_ROOMS);
      }
    } catch {
      // mock fallback
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const copyStreamKey = async () => {
    try {
      await navigator.clipboard.writeText(MOCK_ACTIVE_STREAM.streamKey);
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    } catch {
      // Fallback copy not available
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.07 } },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.35 } },
  };

  return (
    <div className="min-h-screen bg-gray-50/50 p-6 lg:p-8">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="mx-auto max-w-7xl space-y-6"
      >
        {/* Header */}
        <motion.div variants={itemVariants}>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">📡 直播开播</h1>
            <p className="mt-1 text-sm text-gray-500">创建和管理您的直播场次</p>
          </div>
        </motion.div>

        {/* Stats Bar */}
        <motion.div variants={itemVariants}>
          <div className="grid grid-cols-3 gap-4 lg:grid-cols-3">
            {[
              { label: '总开播次数', value: stats.totalSessions, icon: Radio, color: 'text-blue-600 bg-blue-50' },
              { label: '累计观看', value: stats.totalViews.toLocaleString(), icon: Users, color: 'text-purple-600 bg-purple-50' },
              { label: '最长单场', value: stats.longestSession, icon: Clock, color: 'text-emerald-600 bg-emerald-50' },
            ].map((stat) => (
              <div key={stat.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className={`flex h-9 w-9 items-center justify-center rounded-lg ${stat.color}`}>
                    <stat.icon className="h-4.5 w-4.5" />
                  </div>
                  <div>
                    <p className="text-xs text-gray-500">{stat.label}</p>
                    <p className="text-xl font-bold text-gray-900">{stat.value}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* Active Stream Card */}
        <AnimatePresence>
          {hasActiveStream && (
            <motion.div
              variants={itemVariants}
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
            >
              <div className="overflow-hidden rounded-xl border-2 border-red-200 bg-white shadow-md">
                {/* Red accent bar */}
                <div className="h-1 bg-gradient-to-r from-red-500 to-red-400" />

                <div className="p-6">
                  <div className="flex flex-col gap-6 lg:flex-row">
                    {/* Preview area */}
                    <div className="relative w-full shrink-0 overflow-hidden rounded-lg bg-gray-900 lg:w-[480px]">
                      {/* Placeholder preview */}
                      <div className="flex aspect-video items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900">
                        <div className="text-center">
                          <Radio className="mx-auto h-12 w-12 text-red-500" />
                          <p className="mt-2 text-sm text-gray-400">直播画面预览</p>
                        </div>
                      </div>

                      {/* Live badge overlay */}
                      <div className="absolute left-3 top-3 flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-medium text-white shadow-lg">
                        <span className="relative flex h-2 w-2">
                          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                          <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
                        </span>
                        直播中
                      </div>

                      {/* Viewer count overlay */}
                      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-xs text-white backdrop-blur-sm">
                        <Users className="h-3.5 w-3.5" />
                        {MOCK_ACTIVE_STREAM.viewerCount.toLocaleString()}
                      </div>

                      {/* Duration timer overlay */}
                      <div className="absolute bottom-3 left-3 flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 font-mono text-xs text-white backdrop-blur-sm">
                        <Clock className="h-3.5 w-3.5" />
                        {formatDuration(liveDuration)}
                      </div>
                    </div>

                    {/* Stream info + controls */}
                    <div className="flex-1 space-y-4">
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-xl font-bold text-gray-900">{MOCK_ACTIVE_STREAM.title}</h2>
                          <span className={`rounded px-2 py-0.5 text-xs font-medium ${PLATFORM_COLORS[MOCK_ACTIVE_STREAM.platform]}`}>
                            {PLATFORM_LABELS[MOCK_ACTIVE_STREAM.platform]}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-gray-500">
                          房间号：{MOCK_ACTIVE_STREAM.roomId}
                        </p>
                      </div>

                      {/* Quick metrics */}
                      <div className="grid grid-cols-3 gap-3">
                        <div className="rounded-lg bg-gray-50 p-3 text-center">
                          <p className="text-xs text-gray-500">当前观众</p>
                          <p className="mt-0.5 text-lg font-bold text-gray-900">{MOCK_ACTIVE_STREAM.viewerCount.toLocaleString()}</p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-3 text-center">
                          <p className="text-xs text-gray-500">历史峰值</p>
                          <p className="mt-0.5 text-lg font-bold text-gray-900">{(MOCK_ACTIVE_STREAM.viewerCount * 1.3).toLocaleString()}</p>
                        </div>
                        <div className="rounded-lg bg-gray-50 p-3 text-center">
                          <p className="text-xs text-gray-500">直播时长</p>
                          <p className="mt-0.5 text-lg font-bold text-gray-900 font-mono">{formatDuration(liveDuration)}</p>
                        </div>
                      </div>

                      {/* Stop button */}
                      <button className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700">
                        <StopCircle className="h-4 w-4" />
                        结束直播
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Start New Stream Section */}
        <motion.div variants={itemVariants}>
          <div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
            <h2 className="mb-5 text-lg font-semibold text-gray-900">🎬 开启新直播</h2>

            <div className="space-y-5">
              {/* Title input */}
              <div>
                <label className="mb-1.5 block text-sm font-medium text-gray-700">直播标题</label>
                <input
                  type="text"
                  value={streamTitle}
                  onChange={(e) => setStreamTitle(e.target.value)}
                  placeholder="请输入直播标题（最多30字）"
                  maxLength={30}
                  className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* Platform selection */}
              <div>
                <label className="mb-2 block text-sm font-medium text-gray-700">推流平台</label>
                <div className="flex flex-wrap gap-3">
                  {(Object.keys(PLATFORM_LABELS) as Platform[]).map((platform) => (
                    <button
                      key={platform}
                      onClick={() => setSelectedPlatform(platform)}
                      className={`inline-flex items-center gap-2 rounded-lg border-2 px-4 py-2.5 text-sm font-medium transition-all ${
                        selectedPlatform === platform
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'
                      }`}
                    >
                      <Radio className="h-4 w-4" />
                      {PLATFORM_LABELS[platform]}
                    </button>
                  ))}
                </div>
              </div>

              {/* Stream URL & Key */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">推流地址（RTMP）</label>
                  <div className="flex items-center rounded-lg border border-gray-300 bg-gray-50 px-4 py-2.5">
                    <code className="truncate text-sm text-gray-700">{MOCK_ACTIVE_STREAM.streamUrl}</code>
                  </div>
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">推流码（Stream Key）</label>
                  <div className="flex items-center gap-2 rounded-lg border border-gray-300 bg-gray-50 px-4 py-2.5">
                    <code className="flex-1 truncate font-mono text-sm text-gray-700">
                      {copiedKey ? MOCK_ACTIVE_STREAM.streamKey : '••••••••••••••••'}
                    </code>
                    <button
                      onClick={copyStreamKey}
                      className="shrink-0 rounded p-1 text-gray-400 hover:text-blue-600 hover:bg-blue-50"
                      title={copiedKey ? '已复制' : '复制'}
                    >
                      {copiedKey ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* OBS Instructions (Collapsible) */}
              <div className="rounded-lg border border-gray-200 overflow-hidden">
                <button
                  onClick={() => setShowObsInstructions(!showObsInstructions)}
                  className="flex w-full items-center justify-between p-4 text-left hover:bg-gray-50/50 transition-colors"
                >
                  <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
                    <Settings2 className="h-4 w-4" />
                    OBS / 推流软件设置指南
                  </div>
                  {showObsInstructions ? <ChevronUp className="h-4 w-4 text-gray-400" /> : <ChevronDown className="h-4 w-4 text-gray-400" />}
                </button>
                <AnimatePresence>
                  {showObsInstructions && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.25 }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-gray-100 space-y-3 p-4 bg-gray-50/50">
                        {[
                          { step: '1', text: '打开 OBS Studio，进入「设置」→「推流」' },
                          { step: '2', text: '服务选择「自定义 / Custom」' },
                          { step: '3', text: '服务器（Server）填入上方推流地址' },
                          { step: '4', text: '串流密钥（Stream Key）填入推流码，点击「显示」可查看完整密钥' },
                          { step: '5', text: '返回主界面，点击「开始推流」即可开始直播' },
                        ].map((instruction) => (
                          <div key={instruction.step} className="flex items-start gap-3">
                            <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xs font-bold text-blue-700">
                              {instruction.step}
                            </span>
                            <p className="text-sm text-gray-600 pt-0.5">{instruction.text}</p>
                          </div>
                        ))}
                        <div className="flex items-start gap-2 rounded-lg bg-blue-50 p-3 mt-2">
                          <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-500" />
                          <p className="text-xs text-blue-700">
                            请确保网络稳定，推荐上行带宽 ≥ 5Mbps。如遇推流失败，请检查推流地址和密钥是否正确。
                          </p>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Start button */}
              <button
                disabled={!streamTitle.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                开始直播
              </button>
            </div>
          </div>
        </motion.div>

        {/* My Live Rooms History */}
        <motion.div variants={itemVariants}>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">📋 我的直播间记录</h2>
          <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
            {/* Table header */}
            <div className="hidden grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr_auto] gap-4 border-b border-gray-100 bg-gray-50/80 px-5 py-3 text-xs font-medium uppercase tracking-wide text-gray-500 lg:grid">
              <span>房间号 / 标题</span>
              <span>平台</span>
              <span>状态</span>
              <span>时长</span>
              <span>观众数</span>
              <span>开播时间</span>
              <span>操作</span>
            </div>

            {/* Table body */}
            <div className="divide-y divide-gray-50">
              {loading
                ? Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="animate-pulse grid gap-4 px-5 py-4 lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr_auto]">
                      <div className="h-4 w-32 rounded bg-gray-200" />
                      <div className="h-4 w-16 rounded bg-gray-200" />
                      <div className="h-5 w-16 rounded-full bg-gray-200" />
                      <div className="h-3 w-16 rounded bg-gray-200 self-center" />
                      <div className="h-3 w-16 rounded bg-gray-200 self-center" />
                      <div className="h-3 w-24 rounded bg-gray-200 self-center" />
                      <div className="h-6 w-16 rounded bg-gray-200 self-center" />
                    </div>
                  ))
                : rooms.map((room) => (
                    <motion.div
                      key={room.id}
                      layout
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="grid gap-3 px-5 py-4 items-center hover:bg-gray-50/50 transition-colors lg:grid-cols-[1fr_1fr_1fr_1fr_1fr_1fr_auto]"
                    >
                      {/* Room info - mobile friendly */}
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-900">{room.title}</p>
                        <p className="mt-0.5 text-xs text-gray-400 font-mono">{room.roomId}</p>
                      </div>

                      {/* Platform badge */}
                      <div>
                        <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium ${PLATFORM_COLORS[room.platform]}`}>
                          {PLATFORM_LABELS[room.platform]}
                        </span>
                      </div>

                      {/* Status */}
                      <div>
                        <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          room.status === 'live'
                            ? 'bg-red-50 text-red-700'
                            : 'bg-gray-100 text-gray-600'
                        }`}>
                          {room.status === 'live' ? (
                            <>
                              <CircleDot className="h-3 w-3 animate-pulse text-red-500" /> 直播中
                            </>
                          ) : (
                            <>
                              <StopCircle className="h-3 w-3" /> 已结束
                            </>
                          )}
                        </span>
                      </div>

                      {/* Duration */}
                      <div className="text-sm text-gray-600">{room.duration}</div>

                      {/* Viewers */}
                      <div className="text-sm text-gray-600">
                        <span className="font-medium">{room.viewers.toLocaleString()}</span>
                        <span className="text-xs text-gray-400 ml-1">/ {room.maxViewers.toLocaleString()} 峰值</span>
                      </div>

                      {/* Date */}
                      <div className="text-sm text-gray-500 hidden lg:block">{room.startedAt}</div>

                      {/* Actions */}
                      <div className="flex items-center gap-1">
                        <button className="rounded-lg p-1.5 text-gray-400 hover:bg-blue-50 hover:text-blue-600" title="回放">
                          <PlayCircle className="h-4 w-4" />
                        </button>
                        <button className="rounded-lg p-1.5 text-gray-400 hover:bg-purple-50 hover:text-purple-600" title="数据详情">
                          <Eye className="h-4 w-4" />
                        </button>
                      </div>
                    </motion.div>
                  ))}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
