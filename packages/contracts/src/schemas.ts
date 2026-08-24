/**
 * 共享数据模型（跨端通用）
 * 用 TS interface 描述，不引入 Zod 以避免新依赖
 */

// ─── Tax ───
export interface TaxRate {
  id: string;
  country: string;
  countryCode: string;
  rate: number;       // 百分比，例 15 表示 15%
  type: 'corporate' | 'vat' | 'personal' | 'withholding';
  effectiveFrom: string;  // ISO date
}

export interface TaxFiling {
  id: string;
  period: string;        // 例 "2025-Q1" 或 "2025-06"
  type: 'quarterly' | 'annual' | 'monthly';
  amount: number;        // 应纳税额
  currency: string;
  status: 'draft' | 'submitted' | 'paid' | 'overdue';
  dueDate: string;
  submittedAt?: string;
}

// ─── DLC ───
export interface DlcLevel {
  id: string;
  level: number;        // 1, 2, 3, ...
  name: string;         // "Lv.1 新手"
  minPoints: number;
  benefits: string[];
  currentPoints?: number;  // 当前用户的积分（仅 h5 用）
}

export interface DlcTransaction {
  id: string;
  type: 'earn' | 'spend' | 'transfer-in' | 'transfer-out';
  amount: number;
  currency: 'DLC';
  source: string;       // "全球支付返佣" / "DLC 升级消耗" 等
  createdAt: string;
}

// ─── Payment ───
export interface PaymentChannel {
  id: string;
  name: string;          // "Stripe" / "支付宝国际" / "USDT-TRC20"
  type: 'card' | 'wallet' | 'crypto' | 'bank';
  enabled: boolean;
  feeRate: number;       // 0.029 表示 2.9%
  supportedCurrencies: string[];
}

export interface PaymentTransaction {
  id: string;
  channelId: string;
  channelName: string;
  amount: number;
  currency: string;
  counterparty: string;  // 对方账户/姓名
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  createdAt: string;
}

// ─── Company ───
export interface Company {
  id: string;
  name: string;
  jurisdiction: 'samoa' | 'hk' | 'bvi' | 'singapore' | 'usa';
  status: 'draft' | 'kyc' | 'registered' | 'active' | 'closed';
  registeredAt?: string;
}

// ─── DID / Identity ───
export interface DidIdentity {
  did: string;           // did:wopc:xxx
  status: 'unverified' | 'pending' | 'verified' | 'revoked';
  sbtCount: number;
  issuedAt?: string;
}

// ─── Notification ───
export interface Notification {
  id: string;
  type: 'system' | 'finance' | 'kyc' | 'social';
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}
