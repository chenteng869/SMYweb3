export const APP_NAME = 'WOPC 会员中心';
export const APP_VERSION = '1.0.0';

// DLC 等级定义
export const DLC_LEVELS = [
  { level: 1, name: 'Bronze', color: '#8B4513', minDvc: 0, maxDvc: 10000, commissionRate: 5, weight: 1 },
  { level: 2, name: 'Silver', color: '#C0C0C0', minDvc: 10001, maxDvc: 50000, commissionRate: 10, weight: 2 },
  { level: 3, name: 'Gold', color: '#FFD700', minDvc: 50001, maxDvc: 200000, commissionRate: 15, weight: 5 },
  { level: 4, name: 'Platinum', color: '#E5E4E2', minDvc: 200001, maxDvc: 1000000, commissionRate: 20, weight: 10 },
  { level: 5, name: 'Diamond', color: '#B9F2FF', minDvc: 1000001, maxDvc: Infinity, commissionRate: 25, weight: 20 },
] as const;

export type DlcLevelName = typeof DLC_LEVELS[number]['name'];

// KYC 状态
export const KYC_STATUS = {
  unverified: { label: '未认证', color: 'bg-gray-100 text-gray-700' },
  pending: { label: '审核中', color: 'bg-yellow-100 text-yellow-700' },
  verified: { label: '已通过', color: 'bg-green-100 text-green-700' },
  rejected: { label: '已拒绝', color: 'bg-red-100 text-red-700' },
} as const;

// DID 状态
export const DID_STATUS = {
  pending: { label: '待创建', color: 'bg-gray-100 text-gray-700' },
  created: { label: '已创建', color: 'bg-blue-100 text-blue-700' },
  kyc_pending: { label: 'KYC审核中', color: 'bg-yellow-100 text-yellow-700' },
  verified: { label: '已验证', color: 'bg-blue-100 text-blue-700' },
  active: { label: '已激活', color: 'bg-green-100 text-green-700' },
  restricted: { label: '受限', color: 'bg-orange-100 text-orange-700' },
  frozen: { label: '已冻结', color: 'bg-red-100 text-red-700' },
  revoked: { label: '已撤销', color: 'bg-red-100 text-red-700' },
  deactivated: { label: '已停用', color: 'bg-gray-100 text-gray-700' },
} as const;
