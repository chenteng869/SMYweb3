// ⚠️ 自动生成，请勿手改！
// 由 scripts/gen-menu.ts 生成，请修改 packages/contracts/src/menuMapping.ts 后重新跑 gen-menu
import type { FeatureKey } from './features';

export interface MenuNodeBinding {
  feature: FeatureKey;
  menuKey: string;
  menuPath: string;
  showH5Link: boolean;
  h5Paths: string[];
}

/** feature → H5 同源路径（用于 admin 侧边栏显示"也在 H5 端"链接） */
export const H5_PATHS_BY_FEATURE: Record<string, string[]> = {
  "platform": [],
  "user": [],
  "company": [
    "/company-register"
  ],
  "bank": [
    "/bank-account"
  ],
  "payment": [
    "/payments/console",
    "/payments/channels",
    "/payments/transactions"
  ],
  "paymentLegacy": [
    "/payment-console"
  ],
  "ai": [
    "/ai",
    "/ai-chat/:agentId",
    "/ai-business-card"
  ],
  "tax": [
    "/tax/calculator",
    "/tax/rates",
    "/tax/filings"
  ],
  "taxLegacy": [
    "/tax-calculator"
  ],
  "dlc": [
    "/dlc/levels",
    "/dlc/transactions"
  ],
  "dlcLegacy": [
    "/dlc-level"
  ],
  "dvsf": [],
  "legal": [
    "/legal-hub"
  ],
  "video": [
    "/video-center",
    "/video/:id"
  ],
  "media": [
    "/media-center"
  ],
  "document": [
    "/documents"
  ],
  "order": [],
  "notification": [
    "/notifications"
  ],
  "blockchain": [],
  "did": [
    "/did-identity"
  ],
  "aiCard": [
    "/ai-business-card"
  ],
  "openclaw": [],
  "n8n": [],
  "bpm": [],
  "live": [],
  "acquisition": [
    "/vmos-cloud"
  ],
  "vmos": [
    "/vmos-cloud"
  ],
  "aiTv": [],
  "command": [],
  "security": [],
  "system": [
    "/settings"
  ],
  "registerLegacy": [],
  "mobileOnly": [
    "/",
    "/discover",
    "/services",
    "/profile",
    "/login",
    "/register"
  ]
};

/** feature → admin menu key 列表（用于 admin 侧边栏 hover 提示） */
export const MENU_KEYS_BY_FEATURE: Record<string, string[]> = {
  "platform": [
    "dashboard"
  ],
  "user": [
    "users",
    "users-dashboard",
    "users-list",
    "users-kyc",
    "users-roles",
    "users-risk",
    "users-audit",
    "users-sessions",
    "users-tags"
  ],
  "company": [
    "companies",
    "companies-dashboard",
    "companies-list",
    "companies-directors",
    "companies-banks",
    "companies-shareholders",
    "companies-financials",
    "companies-compliance",
    "companies-changelog",
    "registration",
    "reg-domestic",
    "reg-overseas",
    "reg-privacy",
    "reg-contracts"
  ],
  "bank": [
    "banks",
    "banks-list",
    "banks-transactions"
  ],
  "payment": [
    "payments",
    "payments-transactions",
    "payments-channels",
    "payments-rates",
    "payments-reconciliation"
  ],
  "paymentLegacy": [],
  "ai": [
    "ai",
    "ai-agents",
    "ai-messages",
    "ai-todos",
    "ai-knowledge",
    "ai-models",
    "ai-models-list",
    "ai-recognition",
    "ai-recommend",
    "ai-prompts",
    "ai-cost"
  ],
  "tax": [
    "tax",
    "tax-rates",
    "tax-calculator",
    "tax-filings"
  ],
  "taxLegacy": [],
  "dlc": [
    "dlc",
    "dlc-levels",
    "dlc-transactions",
    "dlc-distributions"
  ],
  "dlcLegacy": [],
  "dvsf": [
    "dvsf",
    "dvsf-pools",
    "dvsf-records",
    "dvsf-reports"
  ],
  "legal": [
    "legal",
    "legal-compliance",
    "legal-contracts",
    "legal-alerts"
  ],
  "video": [
    "videos",
    "videos-list",
    "videos-comments",
    "videos-categories"
  ],
  "media": [
    "media",
    "media-list",
    "media-schedule",
    "media-analytics"
  ],
  "document": [
    "docs",
    "docs-list",
    "docs-versions",
    "docs-categories"
  ],
  "order": [
    "orders",
    "orders-list",
    "orders-tickets",
    "orders-analytics"
  ],
  "notification": [
    "notifications",
    "notifications-list",
    "notifications-templates",
    "notifications-settings"
  ],
  "blockchain": [
    "blockchain",
    "bc-deposit-service",
    "bc-evidence",
    "bc-files",
    "bc-signing",
    "bc-reports"
  ],
  "did": [
    "bc-did",
    "did-list",
    "did-issue",
    "did-cards"
  ],
  "aiCard": [
    "ai-card",
    "aicard-dashboard",
    "aicard-designer",
    "aicard-library",
    "aicard-share",
    "aicard-analytics",
    "aicard-settings"
  ],
  "openclaw": [
    "openclaw",
    "openclaw-orchestrate",
    "openclaw-marketplace",
    "openclaw-finetune",
    "openclaw-monitor"
  ],
  "n8n": [
    "n8n",
    "n8n-editor",
    "n8n-triggers",
    "n8n-history",
    "n8n-templates"
  ],
  "bpm": [
    "bpm",
    "bpm-modeling",
    "bpm-running",
    "bpm-monitor",
    "bpm-analysis"
  ],
  "live": [
    "live",
    "live-rooms",
    "live-wechat",
    "live-douyin",
    "live-kuaishou",
    "live-analytics"
  ],
  "acquisition": [
    "acquisition",
    "acq-dashboard",
    "acq-douyin",
    "acq-kuaishou",
    "acq-xiaohongshu",
    "acq-weixin-video",
    "acq-facebook",
    "acq-linkedin",
    "acq-google",
    "acq-whatsapp",
    "acq-tiktok",
    "acq-line",
    "acq-influencers",
    "acq-strategies",
    "acq-vmos"
  ],
  "vmos": [],
  "aiTv": [
    "ai-tv",
    "ai-tv-dashboard",
    "ai-tv-humans",
    "ai-tv-sources",
    "ai-tv-articles",
    "ai-tv-schedule",
    "ai-tv-tts",
    "ai-tv-push",
    "ai-tv-assets"
  ],
  "command": [
    "command",
    "cmd-trends",
    "cmd-viz",
    "cmd-assets",
    "cmd-overview",
    "cmd-alerts",
    "cmd-riskmap",
    "cmd-video",
    "cmd-emergency",
    "cmd-performance",
    "cmd-heatmap",
    "cmd-viz-showcase",
    "cmd-assets-overview",
    "cmd-3d",
    "cmd-ai-dev",
    "cmd-geo-spatial",
    "cmd-cyber-threat"
  ],
  "security": [
    "security",
    "sec-dashboard",
    "sec-intrusion",
    "sec-firewall",
    "sec-vuln",
    "sec-access",
    "sec-audit",
    "sec-threat",
    "sec-incident",
    "sec-encryption",
    "sec-policy"
  ],
  "system": [
    "api-docs",
    "system"
  ],
  "registerLegacy": [],
  "mobileOnly": []
};

/** 总条目统计 */
export const MENU_BINDING_STATS = {
  features: 33,
  menuKeys: 171,
  generatedAt: '2026-06-23T20:16:14.293Z',
} as const;
