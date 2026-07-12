// 工具函数
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatNumber(n: number, prefix = '', suffix = '') {
  if (n === null || n === undefined) return '-';
  return `${prefix}${n.toLocaleString('en-US')}${suffix}`;
}

export function formatDate(d: string | Date | null | undefined, withTime = true) {
  if (!d) return '-';
  const date = typeof d === 'string' ? new Date(d) : d;
  if (isNaN(date.getTime())) return '-';
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  if (!withTime) return `${y}-${m}-${day}`;
  const h = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${y}-${m}-${day} ${h}:${min}`;
}

export function statusLabel(status: string, type?: string) {
  if (!status) return '-';
  const labels: Record<string, string> = {
    // ===== 文档第10节业务状态标签体系 =====
    // 成功类 - 绿色系
    active: '活跃', success: '成功', completed: '已完成', verified: '已验证',
    passed: '已通过', approved: '已批准', published: '已发布', online: '在线',
    minted: '已上链', good: '良好', normal: '正常', resolved: '已解决',

    // 待审核/处理中 - 蓝色系
    pending: '待审核', processing: '处理中', reviewing: '审核中', scheduled: '已计划',
    new: '新建', created: '已创建', pending_review: '待审核', in_progress: '进行中',
    minting: '上链中', syncing: '同步中', deploying: '部署中', training: '训练中',

    // 需关注/待补充 - 黄色系
    warning: '警告', needs_info: '需补资料', needs_action: '需处理',
    pending_payment: '待付款', partial: '部分完成', retrying: '重试中',
    draft: '草稿', paused: '已暂停',

    // 拒绝/失败 - 红色系
    failed: '失败', rejected: '拒绝', error: '错误', expired: '已过期',
    revoked: '已吊销', cancelled: '已取消', offline: '离线',
    critical: '严重', overdue: '逾期', blocked: '已屏蔽', risk: '风险',
    chain_failed: '上链失败', verification_failed: '验证失败',

    // 高风险/人工干预 - 橙色系
    high_risk: '高风险', manual_review: '人工复核', suspicious: '可疑',
    flagged: '已标记', anomaly: '异常',

    // 冻结/限制 - 紫色系
    frozen: '已冻结', suspended: '已暂停(限制)', restricted: '已限制',
    locked: '已锁定', disabled: '已禁用', inactive: '停用',

    // 合规/监管 - 靛蓝色系
    compliance_check: '合规复核中', regulatory: '监管审查',
    audit: '审计中', under_investigation: '调查中',

    // 订单类型
    company_registration: '公司注册', bank_account: '银行开户',
    payment_setup: '支付接入', compliance: '合规咨询', tax_filing: '税务申报',

    // 默认
    unverified: '未认证', unknown: '未知',
  };
  if (type && type.endsWith('status')) {
    return labels[status] || status;
  }
  return labels[status] || status;
}

/**
 * 状态颜色映射 - 严格遵循文档第10节《后台业务状态色体系》
 * 8种语义色：绿(成功) / 蓝(待审) / 黄(待处) / 红(拒绝) / 橙(高风险) / 紫(冻结) / 靛(合规) / 灰(默认)
 */
export function statusColor(status: string): string {
  const map: Record<string, string> = {
    // === 绿色：成功/通过/已上链 (#16A34A) ===
    active: 'bg-emerald-100 text-emerald-800',
    success: 'bg-emerald-100 text-emerald-800',
    completed: 'bg-emerald-100 text-emerald-800',
    verified: 'bg-emerald-100 text-emerald-800',
    passed: 'bg-emerald-100 text-emerald-800',
    approved: 'bg-emerald-100 text-emerald-800',
    published: 'bg-emerald-100 text-emerald-800',
    online: 'bg-emerald-100 text-emerald-800',
    minted: 'bg-emerald-100 text-emerald-800',
    good: 'bg-emerald-100 text-emerald-800',
    normal: 'bg-emerald-100 text-emerald-800',
    resolved: 'bg-emerald-100 text-emerald-800',

    // === 蓝色：待审核/已创建/上链中 (#1677FF) ===
    pending: 'bg-blue-100 text-blue-700',
    processing: 'bg-blue-100 text-blue-700',
    reviewing: 'bg-blue-100 text-blue-700',
    scheduled: 'bg-blue-100 text-blue-700',
    new: 'bg-blue-100 text-blue-700',
    created: 'bg-blue-100 text-blue-700',
    pending_review: 'bg-blue-100 text-blue-700',
    in_progress: 'bg-blue-100 text-blue-700',
    minting: 'bg-blue-100 text-blue-700',
    syncing: 'bg-blue-100 text-blue-700',
    deploying: 'bg-blue-100 text-blue-700',
    training: 'bg-blue-100 text-blue-700',

    // === 黄色：待处理/需补资料/待上链 (#F59E0B) ===
    warning: 'bg-amber-100 text-amber-800',
    needs_info: 'bg-amber-100 text-amber-800',
    needs_action: 'bg-amber-100 text-amber-800',
    pending_payment: 'bg-amber-100 text-amber-800',
    partial: 'bg-amber-100 text-amber-800',
    retrying: 'bg-amber-100 text-amber-800',
    draft: 'bg-amber-100 text-amber-800',
    paused: 'bg-amber-100 text-amber-800',

    // === 红色：拒绝/风险/上链失败 (#DC2626) ===
    failed: 'bg-red-100 text-red-800',
    rejected: 'bg-red-100 text-red-800',
    error: 'bg-red-100 text-red-800',
    expired: 'bg-red-100 text-red-800',
    revoked: 'bg-red-100 text-red-800',
    cancelled: 'bg-red-100 text-red-800',
    offline: 'bg-red-100 text-red-800',
    critical: 'bg-red-100 text-red-800',
    overdue: 'bg-red-100 text-red-800',
    blocked: 'bg-red-100 text-red-800',
    risk: 'bg-red-100 text-red-800',
    chain_failed: 'bg-red-100 text-red-800',
    verification_failed: 'bg-red-100 text-red-800',

    // === 橙色：高风险/人工复核 (#F97316) ===
    high_risk: 'bg-orange-100 text-orange-800',
    manual_review: 'bg-orange-100 text-orange-800',
    suspicious: 'bg-orange-100 text-orange-800',
    flagged: 'bg-orange-100 text-orange-800',
    anomaly: 'bg-orange-100 text-orange-800',

    // === 紫色：冻结/限制/已撤销 (#7C3AED) ===
    frozen: 'bg-violet-100 text-violet-800',
    suspended: 'bg-violet-100 text-violet-800',
    restricted: 'bg-violet-100 text-violet-800',
    locked: 'bg-violet-100 text-violet-800',
    disabled: 'bg-violet-100 text-violet-800',
    inactive: 'bg-slate-100 text-slate-600',

    // === 靛蓝：合规/监管 (#4F46E5) ===
    compliance_check: 'bg-indigo-100 text-indigo-800',
    regulatory: 'bg-indigo-100 text-indigo-800',
    audit: 'bg-indigo-100 text-indigo-800',
    under_investigation: 'bg-indigo-100 text-indigo-800',

    // === 灰色：默认/未知 ===
    unverified: 'bg-slate-100 text-slate-600',
    unknown: 'bg-slate-100 text-slate-600',
  };
  return map[status] || 'bg-slate-100 text-slate-600';
}
