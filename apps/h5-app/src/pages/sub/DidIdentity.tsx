import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  Settings,
  ShieldCheck,
  Fingerprint,
  Key,
  Link,
  EyeOff,
  Download,
  Copy,
  Share2,
  RefreshCw,
  CheckCircle,
  Clock,
  ChevronRight,
  Shield,
  Activity,
  Globe,
  Lock,
  FileCheck,
  Loader2,
  Plus,
  Wallet,
} from 'lucide-react';
import TopBar from '@/components/layout/TopBar';
import Card from '@/components/shared/Card';
import GradientButton from '@/components/shared/GradientButton';
import StatusBadge from '@/components/shared/StatusBadge';
import { usePageTitle } from '@/hooks/usePageTitle';
import { useAppStore } from '@/store';
import { h5 } from '@/lib/api';

// ============================
// Types
// ============================
interface DidInfo {
  did: string;
  userId: number;
  status: string;
  kycStatus?: string;
  primaryWallet?: string;
  createdAt?: string;
  activatedAt?: string | null;
}

interface CredentialItem {
  id: string;
  name: string;
  issuer: string;
  issueDate: string;
  expiryDate?: string;
  status: string;
  type: string;
  credentialLevel?: string;
  tokenId?: string;
}

interface ActivityLog {
  id: string;
  time: string;
  action: string;
  target: string;
  status: 'success' | 'pending' | 'error';
}

// ============================
// Icon wrappers for credential types
// ============================
function Building({ size, className }: { size?: number; className?: string }) {
  return (
    <svg width={size || 20} height={size || 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M6 22V10l6-4 6 4v12H6z" />
      <path d="M10 22v-6h4v6" />
      <path d="M2 22h20" />
      <path d="M9 6V4h6v2" />
    </svg>
  );
}

function UserCheck({ size, className }: { size?: number; className?: string }) {
  return (
    <svg width={size || 20} height={size || 20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <polyline points="16 11 18 13 22 9" />
    </svg>
  );
}

function getCredentialIcon(type: string): React.ElementType {
  const iconMap: Record<string, React.ElementType> = {
    business_reg: Building,
    kyc: UserCheck,
    tax: FileCheck,
    KYC_VERIFIED: UserCheck,
    BUSINESS_REG: Building,
    TAX_COMPLIANCE: FileCheck,
  };
  return iconMap[type] || FileCheck;
}

function getCredentialColor(type: string): string {
  const colorMap: Record<string, string> = {
    business_reg: '#00D4AA',
    kyc: '#00D4AA',
    tax: '#F6A623',
    KYC_VERIFIED: '#00D4AA',
    BUSINESS_REG: '#00D4AA',
    TAX_COMPLIANCE: '#F6A623',
    MEMBERSHIP: '#6366f1',
  };
  return colorMap[type] || '#00D4AA';
}

// ============================
// QR Code SVG Component
// ============================
function QRCodeSVG({ did }: { did: string }) {
  const cells: boolean[] = [];
  let hash = 0;
  for (let i = 0; i < did.length; i++) {
    hash = ((hash << 5) - hash + did.charCodeAt(i)) | 0;
  }
  const size = 25;
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      const isCornerPattern =
        (r < 7 && c < 7) || (r < 7 && c >= size - 7) || (r >= size - 7 && c < 7);
      if (isCornerPattern) {
        const inOuter =
          (r === 0 || r === 6 || c === 0 || c === 6) &&
          !(r === 0 && c === 0) &&
          !(r === 0 && c === 6) &&
          !(r === 6 && c === 0) &&
          !(r === 6 && c === 6);
        const inInner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
        cells.push(inOuter || inInner);
      } else {
        const idx = r * size + c;
        const val = Math.abs(((hash * 9301 + 49297) % 233280) / 233280);
        cells.push(idx % 7 === 0 ? true : val > 0.45);
        hash = ((hash * 31 + idx) * 17 + c) | 0;
      }
    }
  }

  const cellSize = 4;
  const svgSize = size * cellSize;

  return (
    <svg width={svgSize} height={svgSize} viewBox={`0 0 ${svgSize} ${svgSize}`} className="rounded-sm">
      <rect width={svgSize} height={svgSize} fill="#FFFFFF" />
      {cells.map((filled, i) => {
        if (!filled) return null;
        const r = Math.floor(i / size);
        const c = i % size;
        return <rect key={i} x={c * cellSize} y={r * cellSize} width={cellSize} height={cellSize} fill="#0A0E1A" />;
      })}
    </svg>
  );
}

// ============================
// Shortcut Item Component
// ============================
function ShortcutItem({
  icon: Icon,
  label,
  delay,
  onClick,
}: {
  icon: React.ElementType;
  label: string;
  delay: number;
  onClick?: () => void;
}) {
  return (
    <motion.button
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      whileTap={{ scale: 0.93 }}
      onClick={onClick}
      className="flex flex-col items-center gap-2 py-4 rounded-md bg-bg-card border border-white/[0.06] active:border-coral/30 transition-colors"
    >
      <div className="w-11 h-11 rounded-full bg-coral/10 flex items-center justify-center">
        <Icon size={22} className="text-coral" strokeWidth={1.5} />
      </div>
      <span className="text-caption text-text-secondary">{label}</span>
    </motion.button>
  );
}

// ============================
// Credential Card Component
// ============================
function CredentialCard({
  credential,
  index,
}: {
  credential: CredentialItem;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);
  const Icon = getCredentialIcon(credential.type);
  const color = getCredentialColor(credential.type);
  const isIssued = credential.status === '已签发';

  return (
    <motion.div
      initial={{ opacity: 0, x: -15 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.4 + index * 0.08, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
    >
      <Card variant="interactive" padding="md" onClick={() => setExpanded(!expanded)}>
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-md flex items-center justify-center shrink-0" style={{ backgroundColor: `${color}15` }}>
            <Icon size={20} style={{ color }} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between">
              <h4 className="text-body-sm font-medium text-text-primary truncate">{credential.name}</h4>
              <StatusBadge status={isIssued ? 'success' : 'warning'} size="sm">{credential.status}</StatusBadge>
            </div>
            <p className="text-caption text-text-muted mt-0.5">{credential.issuer}</p>

            <AnimatePresence>
              {expanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="pt-2 mt-2 border-t border-white/[0.06] grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] text-text-muted">签发日期</p>
                      <p className="text-caption text-text-secondary">{credential.issueDate}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-muted">有效期至</p>
                      <p className="text-caption text-text-secondary">{credential.expiryDate || '永久有效'}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-muted">凭证类型</p>
                      <p className="text-caption text-text-secondary">{credential.type}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-text-muted">凭证等级</p>
                      <p className="text-caption text-text-secondary">{credential.credentialLevel || 'standard'}</p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <ChevronRight
            size={16}
            className="text-text-muted shrink-0 mt-1"
            style={{ transform: expanded ? 'rotate(90deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
          />
        </div>
      </Card>
    </motion.div>
  );
}

// ============================
// Activity Log Item Component
// ============================
function ActivityItem({ log, index }: { log: ActivityLog; index: number }) {
  const isSuccess = log.status === 'success';

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ delay: 0.5 + index * 0.06, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
      className="flex items-start gap-3 py-2.5 border-b border-white/[0.04] last:border-b-0"
    >
      <div className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${isSuccess ? 'bg-teal/15' : 'bg-warning/15'}`}>
        <Activity size={14} className={isSuccess ? 'text-teal' : 'text-warning'} />
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-body-sm text-text-primary">{log.action}</p>
        <p className="text-caption text-text-muted">{log.target} · {log.time}</p>
      </div>
      <div className={`w-1.5 h-1.5 rounded-full shrink-0 mt-2 ${isSuccess ? 'bg-teal' : 'bg-warning'}`} />
    </motion.div>
  );
}

// ============================
// Main DID Identity Page
// ============================
export default function DidIdentity() {
  const { t } = useTranslation();
  usePageTitle(t('did.title'));
  const addToast = useAppStore((s) => s.addToast);

  // ---- State: 全部从 API 获取 ----
  const [didInfo, setDidInfo] = useState<DidInfo | null>(null);
  const [credentials, setCredentials] = useState<CredentialItem[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [registering, setRegistering] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [copied, setCopied] = useState(false);

  // Derived
  const did = didInfo?.did || '';
  const shortDid = did.length > 18 ? `${did.slice(0, 12)}...${did.slice(-6)}` : did;
  const hasDid = !!did;

  // ---- 加载 DID 数据 ----
  const fetchDidData = useCallback(async () => {
    try {
      const [identityRes, credentialsRes] = await Promise.allSettled([
        h5.did.identity(),
        h5.did.credentials(),
      ]);

      if (identityRes.status === 'fulfilled' && identityRes.value?.data?.success) {
        setDidInfo(identityRes.value.data.data);
      }
      if (credentialsRes.status === 'fulfilled' && credentialsRes.value?.data?.success) {
        setCredentials(credentialsRes.value.data.data || []);
      }
    } catch (err) {
      console.error('Failed to fetch DID data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    fetchDidData().then(() => { if (!mounted) setLoading(false); });
    return () => { mounted = false; };
  }, [fetchDidData]);

  // ---- 创建 DID ----
  const handleCreateDid = async () => {
    if (hasDid) return;
    setRegistering(true);
    try {
      const res = await h5.did.register({});
      if (res.data?.success) {
        addToast({ title: '创建成功', description: 'DID 身份已创建', type: 'success' });
        // 刷新数据
        await fetchDidData();
      } else {
        addToast({ title: '创建失败', description: res.data?.message || '未知错误', type: 'error' });
      }
    } catch (err: any) {
      addToast({ title: '创建失败', description: err?.message || '网络错误', type: 'error' });
    } finally {
      setRegistering(false);
    }
  };

  // ---- 复制 DID ----
  const handleCopyDid = async () => {
    if (!did) return;
    try {
      await navigator.clipboard.writeText(did);
      setCopied(true);
      addToast({ title: 'DID已复制', description: '身份标识符已复制到剪贴板', type: 'success' });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      addToast({ title: '复制失败', description: '请手动复制DID', type: 'error' });
    }
  };

  // ---- 分享 ----
  const handleShare = () => {
    if (navigator.share) {
      navigator.share({ title: '太初国链 DID身份', text: `我的去中心化身份: ${shortDid}` });
    } else {
      addToast({ title: '分享功能', description: '您的设备不支持分享', type: 'info' });
    }
  };

  // ---- 刷新状态 ----
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await fetchDidData();
      addToast({ title: t('did.statusRefreshed'), description: t('did.statusSynced'), type: 'success' });
    } finally {
      setIsRefreshing(false);
    }
  };

  // ---- 快捷功能 ----
  const handleShortcut = (label: string) => {
    if (label === '绑定钱包') {
      addToast({ title: '绑定钱包', description: '请在钱包页面连接后操作', type: 'info' });
    } else {
      addToast({ title: label, description: `${label}功能即将上线`, type: 'info' });
    }
  };

  // ---- Loading 状态 ----
  if (loading) {
    return (
      <div className="min-h-screen bg-bg-dark flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-coral" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-dark">
      {/* Top Bar */}
      <TopBar
        title={t('did.title')}
        showBack
        rightAction={
          <motion.button whileTap={{ scale: 0.9 }} className="w-10 h-10 flex items-center justify-center text-text-primary">
            <Settings size={22} strokeWidth={1.5} />
          </motion.button>
        }
      />

      <div className="px-5 pt-3 pb-8 space-y-5">
        {/* Blockchain Status Indicator */}
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
          className="flex items-center justify-center gap-2"
        >
          <span className="relative flex h-2.5 w-2.5">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-teal opacity-75" />
            <span className="relative inline-flex rounded-full h-full w-full bg-teal" />
          </span>
          <span className="text-caption text-teal font-medium">太初国链 已连接</span>
          <span className="text-caption text-text-muted">· 国密 SM2/SM3</span>
        </motion.div>

        {/* DID Identity Card */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.05, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
        >
          {!hasDid ? (
            /* ===== 未注册 DID 状态 ===== */
            <div className="relative rounded-lg overflow-hidden p-6" style={{
              background: 'linear-gradient(135deg, #1a1a2e 0%, #16213e 100%)',
              border: '1px solid rgba(246, 166, 35, 0.15)',
            }}>
              <div className="relative z-10 text-center space-y-4">
                <div className="w-16 h-16 mx-auto rounded-full bg-coral/10 flex items-center justify-center">
                  <Shield size={28} className="text-coral" />
                </div>
                <div>
                  <h3 className="text-body-lg font-semibold text-text-primary">尚未注册 DID</h3>
                  <p className="text-caption text-text-muted mt-1">创建您的去中心化数字身份</p>
                </div>
                <GradientButton
                  onClick={handleCreateDid}
                  disabled={registering}
                  className="w-full max-w-xs mx-auto"
                >
                  {registering ? (
                    <>
                      <Loader2 size={16} className="animate-spin mr-1.5" />
                      创建中...
                    </>
                  ) : (
                    <>
                      <Plus size={16} className="mr-1.5" />
                      创建 DID 身份
                    </>
                  )}
                </GradientButton>
              </div>
            </div>
          ) : (
            /* ===== 已有 DID ===== */
            <div className="relative rounded-lg overflow-hidden p-5" style={{
              background: 'linear-gradient(135deg, #0A2540 0%, #111827 40%, #0A0E1A 100%)',
              border: '1px solid rgba(246, 166, 35, 0.25)',
            }}>
              <div className="absolute top-0 right-0 w-32 h-32 rounded-full bg-coral/5 -translate-y-1/2 translate-x-1/2" />
              <div className="absolute bottom-0 left-0 w-24 h-24 rounded-full bg-teal/5 translate-y-1/2 -translate-x-1/2" />

              <div className="relative z-10">
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Shield size={18} className="text-coral" />
                    <span className="text-caption text-coral font-medium tracking-wider">太初国链 DID</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <div className="w-2 h-2 rounded-full bg-teal" />
                    <span className="text-[10px] text-teal font-medium">
                      {didInfo?.status === 'ACTIVE' || didInfo?.status === 'VERIFIED' ? '已认证' : didInfo?.status || '活跃'}
                    </span>
                  </div>
                </div>

                {/* QR Code + DID */}
                <div className="flex items-center gap-4">
                  <div className="p-2 bg-white rounded-md shadow-lg shrink-0">
                    <QRCodeSVG did={did} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] text-text-muted mb-1">DID标识符</p>
                    <p className="text-body-sm font-mono text-text-primary break-all leading-tight">{shortDid}</p>
                    <p className="text-[10px] text-text-muted mt-1.5">
                      {t('did.createdAt')}: {didInfo?.createdAt ? new Date(didInfo.createdAt).toLocaleDateString('zh-CN') : '-'}
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex gap-2 mt-4">
                  <motion.button whileTap={{ scale: 0.95 }} onClick={handleCopyDid}
                    className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded bg-white/[0.06] border border-white/[0.08] text-caption text-text-secondary hover:border-coral/30 transition-colors"
                  >
                    {copied ? (<><CheckCircle size={13} className="text-teal" /><span className="text-teal">已复制</span></>) : (<><Copy size={13} />复制DID</>)}
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.95 }} onClick={handleShare}
                    className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded bg-white/[0.06] border border-white/[0.08] text-caption text-text-secondary hover:border-coral/30 transition-colors"
                  >
                    <Share2 size={13} />{t('did.shareIdentity')}
                  </motion.button>
                  <motion.button whileTap={{ scale: 0.95 }} onClick={handleRefresh} disabled={isRefreshing}
                    className="flex-1 flex items-center justify-center gap-1.5 h-9 rounded bg-white/[0.06] border border-white/[0.08] text-caption text-text-secondary hover:border-coral/30 transition-colors disabled:opacity-50"
                  >
                    <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />刷新状态
                  </motion.button>
                </div>

                {/* Last verified */}
                {didInfo?.activatedAt && (
                  <p className="text-[10px] text-text-muted mt-3 text-center">
                    上次验证: {new Date(didInfo.activatedAt).toLocaleString('zh-CN')}
                  </p>
                )}
              </div>
            </div>
          )}
        </motion.div>

        {/* Function Shortcuts Grid */}
        <motion.section initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.15, duration: 0.35 }}>
          <h3 className="text-h4 text-text-primary mb-3">功能服务</h3>
          <div className="grid grid-cols-3 gap-2.5">
            <ShortcutItem icon={ShieldCheck} label="VC凭证管理" delay={0.15} onClick={() => handleShortcut('VC凭证管理')} />
            <ShortcutItem icon={Fingerprint} label="身份验证" delay={0.2} onClick={() => handleShortcut('身份验证')} />
            <ShortcutItem icon={Key} label="授权管理" delay={0.25} onClick={() => handleShortcut('授权管理')} />
            <ShortcutItem icon={Wallet} label="绑定钱包" delay={0.3} onClick={() => handleShortcut('绑定钱包')} />
            <ShortcutItem icon={EyeOff} label="隐私设置" delay={0.35} onClick={() => handleShortcut('隐私设置')} />
            <ShortcutItem icon={Download} label="备份恢复" delay={0.4} onClick={() => handleShortcut('备份恢复')} />
          </div>
        </motion.section>

        {/* VC Credentials Section */}
        <motion.section initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-h4 text-text-primary">数字凭证 (VC)</h3>
            <span className="text-caption text-text-muted">
              {credentials.filter((c) => c.status === '已签发').length}/{credentials.length} 已签发
            </span>
          </div>
          {credentials.length > 0 ? (
            <div className="space-y-2.5">
              {credentials.map((credential, i) => (
                <CredentialCard key={credential.id} credential={credential} index={i} />
              ))}
            </div>
          ) : (
            <Card variant="default" padding="md">
              <div className="text-center py-6">
                <FileCheck size={32} className="mx-auto text-text-muted/40 mb-2" />
                <p className="text-caption text-text-muted">暂无数字凭证</p>
                <p className="text-[11px] text-text-muted/60 mt-1">完成 KYC 认证后将自动获得凭证</p>
              </div>
            </Card>
          )}
        </motion.section>

        {/* Recent Activity Section — 仅在有 DID 时显示 */}
        {hasDid && activityLogs.length > 0 && (
          <motion.section initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
            <h3 className="text-h4 text-text-primary mb-3">{t('did.recentActivity')}</h3>
            <Card variant="default" padding="md">
              <div>{activityLogs.map((log, i) => <ActivityItem key={log.id} log={log} index={i} />)}</div>
            </Card>
          </motion.section>
        )}

        {/* Blockchain Info */}
        <motion.section initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.45, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}>
          <Card variant="glass" padding="md">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-teal/10 flex items-center justify-center shrink-0">
                <Globe size={18} className="text-teal" />
              </div>
              <div className="flex-1">
                <p className="text-body-sm text-text-primary">太初国链联盟链</p>
                <p className="text-caption text-text-muted">
                  共识: PBFT · 国密 SM2/SM3/SM4 支持
                </p>
              </div>
              <div className="w-2 h-2 rounded-full bg-teal animate-pulse" />
            </div>
          </Card>
        </motion.section>

        {/* Security Footer */}
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.55, duration: 0.4 }} className="flex items-start gap-2.5 pt-2">
          <Lock size={13} className="text-text-muted shrink-0 mt-0.5" />
          <p className="text-[11px] text-text-muted leading-relaxed">
            您的DID数据存储在太初国链区块链上，只有您持有私钥。系统不存储任何私钥信息，请妥善保管您的助记词。
          </p>
        </motion.div>
      </div>
    </div>
  );
}
