import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Cloud,
  Play,
  Square,
  RotateCw,
  RefreshCw,
  Power,
  AlertCircle,
  CheckCircle2,
  XCircle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Server,
  Wifi,
  Clock,
} from 'lucide-react';
import usePageTitle from '@/hooks/usePageTitle';
import api from '@/lib/api';

// ============================
// Types
// ============================
type DeviceStatus = 'running' | 'stopped' | 'error';

interface VmosDevice {
  id: string;
  name: string;
  ip: string;
  os: string;
  region: string;
  uptime: string;
  status: DeviceStatus;
}

interface VmosStats {
  total: number;
  running: number;
  stopped: number;
  error: number;
}

interface ActionLog {
  id: string;
  time: string;
  device: string;
  action: string;
  status: 'success' | 'failed' | 'pending';
}

// ============================
// Mock Data
// ============================
const MOCK_DEVICES: VmosDevice[] = [
  { id: '1', name: 'VM001', ip: '10.0.1.101', os: 'Android 14', region: '华东-上海', uptime: '3天12小时', status: 'running' },
  { id: '2', name: 'VM002', ip: '10.0.1.102', os: 'Android 14', region: '华南-深圳', uptime: '1天5小时', status: 'running' },
  { id: '3', name: 'VM003', ip: '10.0.1.103', os: 'Android 13', region: '华北-北京', uptime: '-', status: 'stopped' },
  { id: '4', name: 'VM004', ip: '10.0.1.104', os: 'Android 14', region: '西南-成都', uptime: '-', status: 'error' },
];

const MOCK_STATS: VmosStats = {
  total: 4,
  running: 2,
  stopped: 1,
  error: 1,
};

const MOCK_LOGS: ActionLog[] = [
  { id: '1', time: '10分钟前', device: 'VM001', action: '启动设备', status: 'success' },
  { id: '2', time: '30分钟前', device: 'VM003', action: '停止设备', status: 'success' },
  { id: '3', time: '1小时前', device: 'VM002', action: '重启设备', status: 'success' },
  { id: '4', time: '2小时前', device: 'VM004', action: '启动设备', status: 'failed' },
  { id: '5', time: '3小时前', device: 'VM001', action: '重启设备', status: 'success' },
];

// ============================
// Helpers
// ============================

function getStatusBadge(status: DeviceStatus) {
  const map: Record<DeviceStatus, { label: string; className: string; Icon: typeof CheckCircle2 }> = {
    running: { label: '运行中', className: 'bg-emerald-50 text-emerald-700 border-emerald-200', Icon: CheckCircle2 },
    stopped: { label: '已停止', className: 'bg-gray-50 text-gray-600 border-gray-200', Icon: Square },
    error: { label: '异常', className: 'bg-red-50 text-red-700 border-red-200', Icon: XCircle },
  };
  const { label, className, Icon } = map[status];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${className}`}>
      <Icon className="h-3 w-3" />
      {label}
    </span>
  );
}

function getActionButtons(status: DeviceStatus, deviceId: string) {
  const isRunning = status === 'running';
  const isStopped = status === 'stopped';

  return [
    <button
      key="start"
      disabled={isRunning}
      onClick={() => handleDeviceAction(deviceId, 'start')}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
        isRunning
          ? 'cursor-not-allowed bg-gray-100 text-gray-400'
          : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
      }`}
    >
      <Play className="h-3.5 w-3.5" />
      启动
    </button>,
    <button
      key="stop"
      disabled={isStopped || status === 'error'}
      onClick={() => handleDeviceAction(deviceId, 'stop')}
      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
        isStopped || status === 'error'
          ? 'cursor-not-allowed bg-gray-100 text-gray-400'
          : 'bg-red-50 text-red-700 hover:bg-red-100'
      }`}
    >
      <Square className="h-3.5 w-3.5" />
      停止
    </button>,
    <button
      key="reboot"
      onClick={() => handleDeviceAction(deviceId, 'reboot')}
      className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700 transition-colors hover:bg-blue-100"
    >
      <RotateCw className="h-3.5 w-3.5" />
      重启
    </button>,
  ];
}

// Global action handler (will be bound in component)
let handleDeviceAction: (id: string, action: string) => Promise<void> = async () => {};

// ============================
// Main Component
// ============================

export default function VmosCloud() {
  usePageTitle();

  const [devices, setDevices] = useState<VmosDevice[]>(MOCK_DEVICES);
  const [stats, setStats] = useState<VmosStats>(MOCK_STATS);
  const [logs, setLogs] = useState<ActionLog[]>(MOCK_LOGS);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [logsExpanded, setLogsExpanded] = useState(false);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [devicesRes, statsRes] = await Promise.allSettled([
        api.vmos.devices.list(),
        api.vmos.status(),
      ]);
      if (devicesRes.status === 'fulfilled') {
        setDevices(devicesRes.value.data ?? MOCK_DEVICES);
        // Derive stats from devices if needed
        const d = devicesRes.value.data ?? MOCK_DEVICES;
        setStats({
          total: d.length,
          running: d.filter((x: VmosDevice) => x.status === 'running').length,
          stopped: d.filter((x: VmosDevice) => x.status === 'stopped').length,
          error: d.filter((x: VmosDevice) => x.status === 'error').length,
        });
      }
      if (statsRes.status === 'fulfilled') {
        setStats(statsRes.value.data ?? MOCK_STATS);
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

  // Bind action handler
  handleDeviceAction = useCallback(async (deviceId: string, action: string) => {
    try {
      setActionLoading(`${deviceId}-${action}`);
      const actions: Record<string, () => Promise<unknown>> = {
        start: () => api.vmos.devices.start(deviceId),
        stop: () => api.vmos.devices.stop(deviceId),
        reboot: () => api.vmos.devices.reboot(deviceId),
      };
      await actions[action]?.();
      // Optimistic update
      setDevices((prev) =>
        prev.map((d) => {
          if (d.id !== deviceId) return d;
          if (action === 'start') return { ...d, status: 'running' as DeviceStatus };
          if (action === 'stop') return { ...d, status: 'stopped' as DeviceStatus };
          return d;
        }),
      );
      // Add log entry
      const device = devices.find((d) => d.id === deviceId);
      setLogs((prev) => [
        { id: Date.now().toString(), time: '刚刚', device: device?.name ?? deviceId, action: `${action === 'start' ? '启动' : action === 'stop' ? '停止' : '重启'}设备`, status: 'success' as const },
        ...prev.slice(0, 19),
      ]);
    } catch {
      // Keep current state on failure
    } finally {
      setActionLoading(null);
    }
  }, [devices]);

  const handleBatchAction = async (action: 'startAll' | 'stopAll' | 'rebootAll') => {
    try {
      setActionLoading(`batch-${action}`);
      // Call individual APIs in parallel
      const promises = devices.map((d) => {
        if (action === 'startAll') return api.vmos.devices.start(d.id).catch(() => {});
        if (action === 'stopAll') return api.vmos.devices.stop(d.id).catch(() => {});
        return api.vmos.devices.reboot(d.id).catch(() => {});
      });
      await Promise.allSettled(promises);
      fetchData();
    } finally {
      setActionLoading(null);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: { opacity: 1, transition: { staggerChildren: 0.06 } },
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
        <motion.div variants={itemVariants} className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">☁️ 云手机设备矩阵</h1>
            <p className="mt-1 text-sm text-gray-500">管理和监控您的云手机设备</p>
          </div>
          <div className="flex items-center gap-3">
            <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
              stats.error > 0 ? 'bg-red-50 text-red-700' :
              stats.running > 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-gray-100 text-gray-600'
            }`}>
              {stats.error > 0 ? <AlertCircle className="h-3.5 w-3.5" /> : <CheckCircle2 className="h-3.5 w-3.5" />}
              {stats.running}/{stats.total} 设备在线
            </span>
            <a
              href="#console"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-blue-700"
            >
              打开控制台
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </motion.div>

        {/* Stats Bar */}
        <motion.div variants={itemVariants}>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: '总设备', value: stats.total, icon: Server, color: 'text-blue-600 bg-blue-50' },
              { label: '运行中', value: stats.running, icon: Power, color: 'text-emerald-600 bg-emerald-50' },
              { label: '已停止', value: stats.stopped, icon: Square, color: 'text-gray-600 bg-gray-50' },
              { label: '异常', value: stats.error, icon: XCircle, color: 'text-red-600 bg-red-50' },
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

        {/* Quick Actions */}
        <motion.div variants={itemVariants}>
          <div className="flex flex-wrap gap-3">
            {[
              { label: '一键启动全部', action: 'startAll' as const, variant: 'emerald' },
              { label: '一键停止全部', action: 'stopAll' as const, variant: 'red' },
              { label: '批量重启', action: 'rebootAll' as const, variant: 'blue' },
            ].map((btn) => (
              <button
                key={btn.action}
                onClick={() => handleBatchAction(btn.action)}
                disabled={!!actionLoading?.startsWith('batch')}
                className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                  btn.variant === 'emerald'
                    ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                    : btn.variant === 'red'
                    ? 'bg-red-50 text-red-700 hover:bg-red-100'
                    : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                }`}
              >
                {actionLoading === `batch-${btn.action}` ? (
                  <RefreshCw className="h-4 w-4 animate-spin" />
                ) : btn.action === 'startAll' ? (
                  <Play className="h-4 w-4" />
                ) : btn.action === 'stopAll' ? (
                  <Square className="h-4 w-4" />
                ) : (
                  <RotateCw className="h-4 w-4" />
                )}
                {btn.label}
              </button>
            ))}
            <button
              onClick={fetchData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              刷新
            </button>
          </div>
        </motion.div>

        {/* Device Card Grid */}
        <motion.div variants={itemVariants}>
          <h2 className="mb-4 text-lg font-semibold text-gray-900">设备列表</h2>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {loading
              ? Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="animate-pulse rounded-xl border border-gray-200 bg-white p-5">
                    <div className="h-5 w-24 rounded bg-gray-200" />
                    <div className="mt-4 space-y-3">
                      <div className="h-3 w-full rounded bg-gray-200" />
                      <div className="h-3 w-3/4 rounded bg-gray-200" />
                    </div>
                  </div>
                ))
              : devices.map((device) => (
                  <motion.div
                    key={device.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ y: -2 }}
                    className="rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md"
                  >
                    {/* Header: Name + Status */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                          <Cloud className="h-5 w-5 text-blue-600" />
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{device.name}</h3>
                          <p className="text-xs text-gray-400">{device.ip}</p>
                        </div>
                      </div>
                      {getStatusBadge(device.status)}
                    </div>

                    {/* Info Grid */}
                    <div className="mt-4 grid grid-cols-3 gap-3">
                      <div className="rounded-lg bg-gray-50 p-2.5">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Server className="h-3 w-3" /> 系统
                        </div>
                        <p className="mt-1 text-sm font-medium text-gray-700">{device.os}</p>
                      </div>
                      <div className="rounded-lg bg-gray-50 p-2.5">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Wifi className="h-3 w-3" /> 区域
                        </div>
                        <p className="mt-1 text-sm font-medium text-gray-700">{device.region}</p>
                      </div>
                      <div className="rounded-lg bg-gray-50 p-2.5">
                        <div className="flex items-center gap-1.5 text-xs text-gray-400">
                          <Clock className="h-3 w-3" /> 运行时长
                        </div>
                        <p className="mt-1 text-sm font-medium text-gray-700">{device.uptime}</p>
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="mt-4 flex items-center gap-2 border-t border-gray-100 pt-4">
                      {getActionButtons(device.status, device.id).map((btn) =>
                        // Clone and update loading state for this device
                        <>{btn.key === 'start' && actionLoading === `${device.id}-start`
                          ? <span key={btn.key} className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700"><RefreshCw className="h-3.5 w-3.5 animate-spin" /> 启动中</span>
                          : btn.key === 'stop' && actionLoading === `${device.id}-stop`
                          ? <span key={btn.key} className="inline-flex items-center gap-1.5 rounded-lg bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700"><RefreshCw className="h-3.5 w-3.5 animate-spin" /> 停止中</span>
                          : btn.key === 'reboot' && actionLoading === `${device.id}-reboot`
                          ? <span key={btn.key} className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 text-sm font-medium text-blue-700"><RefreshCw className="h-3.5 w-3.5 animate-spin" /> 重启中</span>
                          : btn
                        }</>
                      )}
                    </div>
                  </motion.div>
                ))}
          </div>
        </motion.div>

        {/* Action Log (Collapsible) */}
        <motion.div variants={itemVariants}>
          <div className="rounded-xl border border-gray-200 bg-white shadow-sm overflow-hidden">
            <button
              onClick={() => setLogsExpanded(!logsExpanded)}
              className="flex w-full items-center justify-between p-5 text-left hover:bg-gray-50/50 transition-colors"
            >
              <h2 className="text-lg font-semibold text-gray-900">操作日志</h2>
              {logsExpanded ? (
                <ChevronUp className="h-5 w-5 text-gray-400" />
              ) : (
                <ChevronDown className="h-5 w-5 text-gray-400" />
              )}
            </button>
            <AnimatePresence>
              {logsExpanded && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="border-t border-gray-100 divide-y divide-gray-50">
                    {logs.map((log) => (
                      <div key={log.id} className="flex items-center gap-4 px-5 py-3">
                        <span className="text-xs text-gray-400 whitespace-nowrap">{log.time}</span>
                        <span className="text-sm font-medium text-gray-700 min-w-[60px]">{log.device}</span>
                        <span className="text-sm text-gray-600 flex-1">{log.action}</span>
                        <span className={`inline-flex items-center gap-1 text-xs font-medium ${
                          log.status === 'success' ? 'text-emerald-600' :
                          log.status === 'failed' ? 'text-red-600' : 'text-amber-600'
                        }`}>
                          {log.status === 'success' ? <CheckCircle2 className="h-3.5 w-3.5" /> :
                           log.status === 'failed' ? <XCircle className="h-3.5 w-3.5" /> :
                           <RefreshCw className="h-3.5 w-3.5 animate-spin" />}
                          {log.status === 'success' ? '成功' : log.status === 'failed' ? '失败' : '处理中'}
                        </span>
                      </div>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
