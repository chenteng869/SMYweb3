/**
 * Feature 真理表（单一真相源）
 *
 * 字段约定：
 * - admin: 后台 web 路径列表（多页面对应多个路径）
 * - h5: H5 移动端路径
 *   - paths: 路径列表
 *   - granularity: 'split' = 多子页 / 'single' = 单页合成
 * - mobileOnly: H5 专属，admin 无对应
 * - adminOnly: 后台专属，H5 无对应（运营/管理/审计）
 * - schema: 关联的共享数据类型（来自 ./schemas.ts）
 *
 * 颗粒度选择标准：
 * - split: 用户高频查询/筛选/排序，需要细颗粒（如税率表、交易明细）
 * - single: 单一流程/消费内容（如注册、看视频、编辑名片）
 *
 * v0.2 - 已对照 admin-web 实际代码修正短别名、补全缺失项
 */

export type H5Granularity = 'split' | 'single' | 'mobileOnly' | 'adminOnly';

export interface H5Mapping {
  paths: string[];
  granularity: H5Granularity;
}

export interface FeatureMapping {
  label: string;
  description?: string;
  admin?: string[];
  h5?: H5Mapping;
  schema?: string;
}

export const FEATURES = {
  // ─── 平台/全局（admin 公共）───
  platform: {
    label: '平台公共',
    description: '登录、首页、404 等平台级路由',
    admin: ['/login', '/', 'dashboard', '*'],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 用户管理（仅后台）───
  user: {
    label: '用户管理',
    description: '用户列表、KYC 审核、等级、邀请、风控、会话',
    admin: [
      'users/list', 'users/kyc', 'users/tags', 'users/dashboard',
      'users/roles', 'users/risk', 'users/audit', 'users/sessions',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 公司注册（H5 单页合成）───
  company: {
    label: '公司注册',
    description: '多司法管辖区的公司注册流程',
    admin: [
      'companies/dashboard', 'companies/list', 'companies/directors',
      'companies/banks', 'companies/shareholders', 'companies/financials',
      'companies/compliance', 'companies/changelog',
      'registration/domestic', 'registration/overseas', 'registration/privacy', 'registration/contracts',
    ],
    h5: { paths: ['/company-register'], granularity: 'single' },
    schema: 'Company',
  },

  // ─── 银行账户（H5 单页，但 admin 路径名不同）───
  bank: {
    label: '银行账户',
    description: '银行账户列表与交易记录',
    admin: ['banks/list', 'banks/transactions'],
    h5: { paths: ['/bank-account'], granularity: 'single' },
  },

  // ─── 支付管理（H5 拆 3 子页）───
  payment: {
    label: '支付管理',
    description: '支付渠道、汇率、交易明细、对账',
    admin: [
      'payments/transactions', 'payments/channels',
      'payments/rates', 'payments/reconciliation',
    ],
    h5: {
      paths: ['/payments/console', '/payments/channels', '/payments/transactions'],
      granularity: 'split',
    },
    schema: 'Payment',
  },
  paymentLegacy: {
    label: '支付管理（旧版单页）',
    description: '向后兼容的支付单页合成版，已被 split 取代',
    h5: { paths: ['/payment-console'], granularity: 'single' },
  },

  // ─── AI 大脑 ──
  ai: {
    label: 'AI 大脑',
    description: 'AI 智能体、消息、待办、知识库',
    admin: [
      'ai/agents', 'ai/messages', 'ai/todos', 'ai/knowledge',
      'ai-models/models', 'ai-models/recognition',
      'ai-models/recommendation', 'ai-models/prompts', 'ai-models/cost',
    ],
    h5: {
      paths: ['/ai', '/ai-chat/:agentId', '/ai-business-card'],
      granularity: 'single',
    },
  },

  // ─── 税务管理（H5 拆 3 子页）───
  tax: {
    label: '税务管理',
    description: '税率、税务计算、申报记录',
    admin: ['tax/rates', 'tax/calculator', 'tax/filings'],
    h5: {
      paths: ['/tax/calculator', '/tax/rates', '/tax/filings'],
      granularity: 'split',
    },
    schema: 'Tax',
  },
  taxLegacy: {
    label: '税务管理（旧版单页）',
    description: '向后兼容的税务单页合成版，已被 split 取代',
    h5: { paths: ['/tax-calculator'], granularity: 'single' },
  },

  // ─── DLC 等级（H5 拆 2 子页）───
  dlc: {
    label: 'DLC 等级',
    description: 'DLC 会员等级、积分、流水、分发',
    admin: ['dlc/levels', 'dlc/transactions', 'dlc/distributions'],
    h5: {
      paths: ['/dlc/levels', '/dlc/transactions'],
      granularity: 'split',
    },
    schema: 'DLC',
  },
  dlcLegacy: {
    label: 'DLC 等级（旧版单页）',
    description: '向后兼容的 DLC 单页合成版，已被 split 取代',
    h5: { paths: ['/dlc-level'], granularity: 'single' },
  },

  // ─── DVSF 分红（仅后台）───
  dvsf: {
    label: 'DVSF 分红',
    description: 'DVSF 矿池、记录、报告',
    admin: ['dvsf/pools', 'dvsf/records', 'dvsf/reports'],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 法务合规（H5 单页合成）───
  legal: {
    label: '法务合规',
    description: '合同、合规检查、告警',
    admin: ['legal/compliance', 'legal/contracts', 'legal/alerts'],
    h5: { paths: ['/legal-hub'], granularity: 'single' },
  },

  // ─── 视频中心（H5 单页）───
  video: {
    label: '视频中心',
    description: '视频管理、评论、分类',
    admin: [
      'videos/list', 'videos/comments', 'videos/categories',
      'video/dashboard', 'video/upload', 'video/library',
      'video/review', 'video/publish', 'video/analytics',
    ],
    h5: { paths: ['/video-center', '/video/:id'], granularity: 'single' },
  },

  // ─── 媒体中心（H5 单页）───
  media: {
    label: '媒体中心',
    description: '内容发布、排期、分析',
    admin: ['media/list', 'media/schedule', 'media/analytics'],
    h5: { paths: ['/media-center'], granularity: 'single' },
  },

  // ─── 文档中心（admin 实际用 docs/，非 documents/）───
  document: {
    label: '文档中心',
    description: '文档列表、版本、分类',
    admin: [
      'docs/list', 'docs/versions', 'docs/categories',
    ],
    h5: { paths: ['/documents'], granularity: 'single' },
  },

  // ─── 订单工单（仅后台）───
  order: {
    label: '订单工单',
    description: '订单列表、工单、分析',
    admin: [
      'orders/list', 'orders/tickets', 'orders/analytics',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 通知管理 ──
  notification: {
    label: '通知管理',
    description: '系统通知、模板、设置',
    admin: [
      'notifications/list', 'notifications/templates',
      'notifications/settings',
    ],
    h5: { paths: ['/notifications'], granularity: 'single' },
    schema: 'Notification',
  },

  // ─── 区块链服务（仅后台）───
  blockchain: {
    label: '区块链服务',
    description: '链上数据、合约、签名、存证、浏览器',
    admin: [
      'blockchain/dashboard', 'blockchain/deposit-service', 'blockchain/evidence',
      'blockchain/files', 'blockchain/signing', 'blockchain/reports',
      'blockchain/explorer', 'blockchain/attestation', 'blockchain/did',
      'blockchain/signature', 'blockchain/contract',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── DID 身份（admin 拆 3 页，H5 单页）───
  did: {
    label: 'DID 身份',
    description: '去中心化身份、签发、名片',
    admin: ['did/list', 'did/issue', 'did/cards'],
    h5: { paths: ['/did-identity'], granularity: 'single' },
    schema: 'DidIdentity',
  },

  // ─── AI 电子名片（admin 6 页，H5 单页）───
  aiCard: {
    label: 'AI 电子名片',
    description: '名片设计、库、分享、分析',
    admin: [
      'ai-card/dashboard', 'ai-card/designer', 'ai-card/library',
      'ai-card/share', 'ai-card/analytics', 'ai-card/settings',
    ],
    h5: { paths: ['/ai-business-card'], granularity: 'single' },
  },

  // ─── OpenClaw 智能体（仅后台）───
  openclaw: {
    label: 'OpenClaw 智能体',
    description: '智能体编排、市场、微调、监控',
    admin: [
      'openclaw/orchestrate', 'openclaw/marketplace',
      'openclaw/finetune', 'openclaw/monitor',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── n8n 工作流（仅后台）───
  n8n: {
    label: 'n8n 工作流',
    description: '工作流编辑器、触发器、历史、模板',
    admin: [
      'n8n/editor', 'n8n/triggers', 'n8n/history', 'n8n/templates',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── BPM 工作流引擎（仅后台）───
  bpm: {
    label: 'BPM 工作流引擎',
    description: '流程建模、运行、监控、分析',
    admin: ['bpm/modeling', 'bpm/running', 'bpm/monitor', 'bpm/analysis'],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 直播管理（仅后台；admin 实际用短别名）───
  live: {
    label: '直播管理',
    description: '直播间、主播、素材、平台分发',
    admin: [
      'live/rooms', 'live/wechat', 'live/douyin', 'live/kuaishou',
      'live/analytics', 'live/dashboard',
      'live/anchors', 'live/materials', 'live/control-center', 'live/room-manager',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── AI 全球获客（仅后台含 VMOS；admin 实际用短别名）───
  acquisition: {
    label: 'AI 全球获客',
    description: '多平台获客、网红、线索、报表',
    admin: [
      'acquisition/dashboard', 'acquisition/domestic', 'acquisition/overseas',
      'acquisition/douyin', 'acquisition/kuaishou', 'acquisition/xiaohongshu',
      'acquisition/weixin-video', 'acquisition/facebook', 'acquisition/linkedin',
      'acquisition/google', 'acquisition/whatsapp', 'acquisition/tiktok', 'acquisition/line',
      'acquisition/influencers', 'acquisition/strategies',
      'acquisition/leads', 'acquisition/influencer-roster', 'acquisition/ai-strategy',
      'acquisition/vmos', 'acquisition/reports',
    ],
    h5: { paths: ['/vmos-cloud'], granularity: 'single' },
  },

  // ─── VMOS 云手机（仅 H5 端用户使用）───
  vmos: {
    label: 'VMOS 云手机',
    description: '云手机算力租用（H5 客户端入口）',
    h5: { paths: ['/vmos-cloud'], granularity: 'single' },
  },

  // ─── AI 电视新闻（仅后台；admin 实际用短别名）───
  aiTv: {
    label: 'AI 电视新闻',
    description: '新闻源、数字人、文章、排期、TTS、推流',
    admin: [
      'ai-tv/dashboard', 'ai-tv/humans', 'ai-tv/sources', 'ai-tv/articles',
      'ai-tv/schedule', 'ai-tv/tts-configs', 'ai-tv/pushes', 'ai-tv/media-assets',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 大屏指挥台（仅后台；admin 实际有嵌套子路径）───
  command: {
    label: '大屏指挥台',
    description: '指挥中心、告警、风险地图、可视化',
    admin: [
      'command/overview', 'command/alerts', 'command/riskmap',
      'command/video', 'command/emergency',
      'command/trends/performance', 'command/trends/heatmap',
      'command/trends/viz/showcase', 'command/trends/viz/assets/overview',
      'command/trends/viz/assets/3d', 'command/trends/viz/assets/ai-dev',
      'command/trends/geo-spatial', 'command/trends/cyber-threat',
      'bigscreen',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 安全防御（仅后台）───
  security: {
    label: '安全防御',
    description: '入侵、防火墙、漏洞、审计、加密',
    admin: [
      'security/dashboard', 'security/intrusion', 'security/firewall',
      'security/vulnerability', 'security/access', 'security/audit',
      'security/threat-intel', 'security/incident', 'security/encryption',
      'security/policy',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 系统管理（admin 用 catch-all；H5 仅有设置）───
  system: {
    label: '系统管理',
    description: '系统设置、用户、角色、审计、API 文档',
    admin: ['system/*'],
    h5: { paths: ['/settings'], granularity: 'single' },
  },

  // ─── 旧版注册（admin-web 用 PascalCase）───
  registerLegacy: {
    label: '旧版注册管理（兼容）',
    description: 'admin-web 中保留的旧版注册模块',
    admin: [
      'register/Dashboard', 'register/UserRegister', 'register/CompanyReg',
      'register/Template', 'register/Config', 'register/Statistics',
    ],
    h5: { paths: [], granularity: 'adminOnly' },
  },

  // ─── 移动端专属 ───
  mobileOnly: {
    label: '移动端专属',
    description: '首页、发现、个人中心、登录、注册',
    h5: {
      paths: [
        '/', '/discover', '/services', '/profile',
        '/login', '/register',
      ],
      granularity: 'mobileOnly',
    },
  },
} as const satisfies Record<string, FeatureMapping>;

/** 所有 feature key 列表 */
export type FeatureKey = keyof typeof FEATURES;

/** H5 端所有路由（扁平化） */
export const H5_ALL_PATHS: string[] = Object.values(FEATURES)
  .flatMap((f) => f.h5?.paths ?? []);

/** Admin 端所有路由（扁平化） */
export const ADMIN_ALL_PATHS: string[] = Object.values(FEATURES)
  .flatMap((f) => f.admin ?? []);

/** 通过 H5 路径反查 feature */
export function findFeatureByH5Path(path: string): FeatureKey | undefined {
  for (const [key, feature] of Object.entries(FEATURES)) {
    if (feature.h5?.paths.some((p) => matchPath(p, path))) {
      return key as FeatureKey;
    }
  }
  return undefined;
}

/** 通过 admin 路径反查 feature */
export function findFeatureByAdminPath(path: string): FeatureKey | undefined {
  for (const [key, feature] of Object.entries(FEATURES)) {
    if (feature.admin?.some((p) => matchPath(p, path))) {
      return key as FeatureKey;
    }
  }
  return undefined;
}

/** 简单路径匹配（支持 :param 占位 + 通配符 * + 自动忽略首尾斜杠差异） */
function matchPath(pattern: string, path: string): boolean {
  // 通配符支持：pattern 含 * 表示匹配任意子路径
  if (pattern.endsWith('*')) {
    const prefix = pattern.slice(0, -1);
    return path.startsWith(prefix);
  }
  const norm = (s: string) => s.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  const patternParts = norm(pattern);
  const pathParts = norm(path);
  if (patternParts.length !== pathParts.length) return false;
  return patternParts.every((p, i) => p.startsWith(':') || p === pathParts[i]);
}
