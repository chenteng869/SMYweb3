/**
 * Feature → Admin Web 菜单节点绑定表
 *
 * 作用：把真理表里的 feature 跟 admin-web/src/lib/constants.ts 里的 MENU 节点关联起来
 * 好处：
 * 1. 在 admin-web 侧边栏每个菜单项上自动显示 H5 同源路径（"也在移动端"链接）
 * 2. 验证脚本可以扫 MENU 节点确保每个都对应一个 feature（防止菜单孤儿）
 * 3. 重构时通过 feature 找菜单节点，反之亦然
 *
 * 约定：
 * - `feature` 必须存在于 FEATURES
 * - `menuKey` 必须存在于 admin-web 的 MENU 数组里
 * - 一对一：一个菜单节点 → 一个 feature（嵌套菜单如 ai-tv/dashboard 写完整 menuKey）
 */

import type { FeatureKey } from './features';

/**
 * 菜单节点绑定类型
 *
 * - page:  可点击导航的页面，menuPath 必须在 admin-web App.tsx 中存在 Route
 * - group: 父级菜单组（容器），自身无对应 Route，menuPath 仅作为「打开后默认落地」参考
 * - label: 纯视觉分组标签（无路径、不可点击），无需绑定到 feature
 */
export type MenuBindingKind = 'page' | 'group' | 'label';

export interface MenuBinding {
  feature?: FeatureKey;   // label 类型可为空
  menuKey: string;        // admin-web MENU 数组里的 key
  menuPath: string;       // 该菜单节点对应的实际路由（group/label 可为空）
  kind: MenuBindingKind;
  showH5Link?: boolean;   // 是否在侧边栏显示"H5 同源"快捷链接
  showDocsLink?: boolean; // 是否显示"查看功能文档"
}

export const MENU_BINDING: Record<string, MenuBinding> = {
  // ─── 平台 ───
  'dashboard': { feature: 'platform', menuKey: 'dashboard', menuPath: '/dashboard', kind: 'page', showH5Link: false },
  'api-docs':  { feature: 'system',   menuKey: 'api-docs',  menuPath: '/system/api-docs', kind: 'page' },
  'system':    { feature: 'system',   menuKey: 'system',    menuPath: '/system/api-docs', kind: 'group' },
  'app-downloads': { feature: 'system', menuKey: 'app-downloads', menuPath: '/app-downloads', kind: 'page' },

  // ─── 大屏指挥台 ───
  'command':   { feature: 'command', menuKey: 'command',   menuPath: '/command/overview', kind: 'group' },
  'cmd-trends':{ feature: 'command', menuKey: 'cmd-trends',menuPath: '/command/trends/performance', kind: 'group' },
  'cmd-viz':   { feature: 'command', menuKey: 'cmd-viz',   menuPath: '/command/trends/viz/showcase', kind: 'group' },
  'cmd-assets':{ feature: 'command', menuKey: 'cmd-assets',menuPath: '/command/trends/viz/assets/overview', kind: 'group' },
  'cmd-overview':    { feature: 'command', menuKey: 'cmd-overview',    menuPath: '/command/overview', kind: 'page' },
  'cmd-alerts':      { feature: 'command', menuKey: 'cmd-alerts',      menuPath: '/command/alerts', kind: 'page' },
  'cmd-riskmap':     { feature: 'command', menuKey: 'cmd-riskmap',     menuPath: '/command/riskmap', kind: 'page' },
  'cmd-video':       { feature: 'command', menuKey: 'cmd-video',       menuPath: '/command/video', kind: 'page' },
  'cmd-emergency':   { feature: 'command', menuKey: 'cmd-emergency',   menuPath: '/command/emergency', kind: 'page' },
  'cmd-performance': { feature: 'command', menuKey: 'cmd-performance', menuPath: '/command/trends/performance', kind: 'page' },
  'cmd-heatmap':     { feature: 'command', menuKey: 'cmd-heatmap',     menuPath: '/command/trends/heatmap', kind: 'page' },
  'cmd-viz-showcase':{ feature: 'command', menuKey: 'cmd-viz-showcase',menuPath: '/command/trends/viz/showcase', kind: 'page' },
  'cmd-assets-overview':{ feature: 'command', menuKey: 'cmd-assets-overview', menuPath: '/command/trends/viz/assets/overview', kind: 'page' },
  'cmd-3d':          { feature: 'command', menuKey: 'cmd-3d',          menuPath: '/command/trends/viz/assets/3d', kind: 'page' },
  'cmd-ai-dev':      { feature: 'command', menuKey: 'cmd-ai-dev',      menuPath: '/command/trends/viz/assets/ai-dev', kind: 'page' },
  'cmd-geo-spatial': { feature: 'command', menuKey: 'cmd-geo-spatial', menuPath: '/command/trends/geo-spatial', kind: 'page' },
  'cmd-cyber-threat':{ feature: 'command', menuKey: 'cmd-cyber-threat',menuPath: '/command/trends/cyber-threat', kind: 'page' },

  // ─── 安全防御 ───
  'security':   { feature: 'security', menuKey: 'security',   menuPath: '/security/dashboard', kind: 'group' },
  'sec-dashboard':    { feature: 'security', menuKey: 'sec-dashboard',    menuPath: '/security/dashboard', kind: 'page' },
  'sec-intrusion':    { feature: 'security', menuKey: 'sec-intrusion',    menuPath: '/security/intrusion', kind: 'page' },
  'sec-firewall':     { feature: 'security', menuKey: 'sec-firewall',     menuPath: '/security/firewall', kind: 'page' },
  'sec-vuln':         { feature: 'security', menuKey: 'sec-vuln',         menuPath: '/security/vulnerability', kind: 'page' },
  'sec-access':       { feature: 'security', menuKey: 'sec-access',       menuPath: '/security/access', kind: 'page' },
  'sec-audit':        { feature: 'security', menuKey: 'sec-audit',        menuPath: '/security/audit', kind: 'page' },
  'sec-threat':       { feature: 'security', menuKey: 'sec-threat',       menuPath: '/security/threat-intel', kind: 'page' },
  'sec-incident':     { feature: 'security', menuKey: 'sec-incident',     menuPath: '/security/incident', kind: 'page' },
  'sec-encryption':   { feature: 'security', menuKey: 'sec-encryption',   menuPath: '/security/encryption', kind: 'page' },
  'sec-policy':       { feature: 'security', menuKey: 'sec-policy',       menuPath: '/security/policy', kind: 'page' },

  // ─── 用户管理 ───
  'users':   { feature: 'user', menuKey: 'users',   menuPath: '/users/dashboard', kind: 'group' },
  'users-dashboard': { feature: 'user', menuKey: 'users-dashboard', menuPath: '/users/dashboard', kind: 'page' },
  'users-list':      { feature: 'user', menuKey: 'users-list',      menuPath: '/users/list', kind: 'page' },
  'users-kyc':       { feature: 'user', menuKey: 'users-kyc',       menuPath: '/users/kyc', kind: 'page' },
  'users-roles':     { feature: 'user', menuKey: 'users-roles',     menuPath: '/users/roles', kind: 'page' },
  'users-risk':      { feature: 'user', menuKey: 'users-risk',      menuPath: '/users/risk', kind: 'page' },
  'users-audit':     { feature: 'user', menuKey: 'users-audit',     menuPath: '/users/audit', kind: 'page' },
  'users-sessions':  { feature: 'user', menuKey: 'users-sessions',  menuPath: '/users/sessions', kind: 'page' },
  'users-tags':      { feature: 'user', menuKey: 'users-tags',      menuPath: '/users/tags', kind: 'page' },

  // ─── 公司管理 ───
  'companies':   { feature: 'company', menuKey: 'companies',   menuPath: '/companies/dashboard', kind: 'group' },
  'companies-dashboard':   { feature: 'company', menuKey: 'companies-dashboard',   menuPath: '/companies/dashboard', kind: 'page' },
  'companies-list':        { feature: 'company', menuKey: 'companies-list',        menuPath: '/companies/list', kind: 'page' },
  'companies-directors':   { feature: 'company', menuKey: 'companies-directors',   menuPath: '/companies/directors', kind: 'page' },
  'companies-banks':       { feature: 'company', menuKey: 'companies-banks',       menuPath: '/companies/banks', kind: 'page' },
  'companies-shareholders':{ feature: 'company', menuKey: 'companies-shareholders',menuPath: '/companies/shareholders', kind: 'page' },
  'companies-financials':  { feature: 'company', menuKey: 'companies-financials',  menuPath: '/companies/financials', kind: 'page' },
  'companies-compliance':  { feature: 'company', menuKey: 'companies-compliance',  menuPath: '/companies/compliance', kind: 'page' },
  'companies-changelog':   { feature: 'company', menuKey: 'companies-changelog',   menuPath: '/companies/changelog', kind: 'page' },

  // ─── AI 智能集群 ───
  'ai-card':   { feature: 'aiCard', menuKey: 'ai-card',   menuPath: '/ai-card/dashboard', kind: 'group' },
  'aicard-dashboard': { feature: 'aiCard', menuKey: 'aicard-dashboard', menuPath: '/ai-card/dashboard', kind: 'page' },
  'aicard-designer':  { feature: 'aiCard', menuKey: 'aicard-designer',  menuPath: '/ai-card/designer', kind: 'page' },
  'aicard-library':   { feature: 'aiCard', menuKey: 'aicard-library',   menuPath: '/ai-card/library', kind: 'page' },
  'aicard-share':     { feature: 'aiCard', menuKey: 'aicard-share',     menuPath: '/ai-card/share', kind: 'page' },
  'aicard-analytics': { feature: 'aiCard', menuKey: 'aicard-analytics', menuPath: '/ai-card/analytics', kind: 'page' },
  'aicard-settings':  { feature: 'aiCard', menuKey: 'aicard-settings',  menuPath: '/ai-card/settings', kind: 'page' },

  'ai':   { feature: 'ai', menuKey: 'ai',   menuPath: '/ai/agents', kind: 'group' },
  'ai-agents':     { feature: 'ai', menuKey: 'ai-agents',     menuPath: '/ai/agents', kind: 'page' },
  'ai-messages':   { feature: 'ai', menuKey: 'ai-messages',   menuPath: '/ai/messages', kind: 'page' },
  'ai-todos':      { feature: 'ai', menuKey: 'ai-todos',      menuPath: '/ai/todos', kind: 'page' },
  'ai-knowledge':  { feature: 'ai', menuKey: 'ai-knowledge',  menuPath: '/ai/knowledge', kind: 'page' },

  'openclaw':   { feature: 'openclaw', menuKey: 'openclaw',   menuPath: '/openclaw/orchestrate', kind: 'group' },
  'openclaw-orchestrate': { feature: 'openclaw', menuKey: 'openclaw-orchestrate', menuPath: '/openclaw/orchestrate', kind: 'page' },
  'openclaw-marketplace': { feature: 'openclaw', menuKey: 'openclaw-marketplace', menuPath: '/openclaw/marketplace', kind: 'page' },
  'openclaw-finetune':    { feature: 'openclaw', menuKey: 'openclaw-finetune',    menuPath: '/openclaw/finetune', kind: 'page' },
  'openclaw-monitor':     { feature: 'openclaw', menuKey: 'openclaw-monitor',     menuPath: '/openclaw/monitor', kind: 'page' },

  'n8n':   { feature: 'n8n', menuKey: 'n8n',   menuPath: '/n8n/editor', kind: 'group' },
  'n8n-editor':    { feature: 'n8n', menuKey: 'n8n-editor',    menuPath: '/n8n/editor', kind: 'page' },
  'n8n-triggers':  { feature: 'n8n', menuKey: 'n8n-triggers',  menuPath: '/n8n/triggers', kind: 'page' },
  'n8n-history':   { feature: 'n8n', menuKey: 'n8n-history',   menuPath: '/n8n/history', kind: 'page' },
  'n8n-templates': { feature: 'n8n', menuKey: 'n8n-templates', menuPath: '/n8n/templates', kind: 'page' },

  'ai-models':   { feature: 'ai', menuKey: 'ai-models',   menuPath: '/ai-models/models', kind: 'group' },
  'ai-models-list':  { feature: 'ai', menuKey: 'ai-models-list',  menuPath: '/ai-models/models', kind: 'page' },
  'ai-recognition':  { feature: 'ai', menuKey: 'ai-recognition',  menuPath: '/ai-models/recognition', kind: 'page' },
  'ai-recommend':    { feature: 'ai', menuKey: 'ai-recommend',    menuPath: '/ai-models/recommendation', kind: 'page' },
  'ai-prompts':      { feature: 'ai', menuKey: 'ai-prompts',      menuPath: '/ai-models/prompts', kind: 'page' },
  'ai-cost':         { feature: 'ai', menuKey: 'ai-cost',         menuPath: '/ai-models/cost', kind: 'page' },

  'bpm':   { feature: 'bpm', menuKey: 'bpm',   menuPath: '/bpm/modeling', kind: 'group' },
  'bpm-modeling': { feature: 'bpm', menuKey: 'bpm-modeling', menuPath: '/bpm/modeling', kind: 'page' },
  'bpm-running':  { feature: 'bpm', menuKey: 'bpm-running',  menuPath: '/bpm/running', kind: 'page' },
  'bpm-monitor':  { feature: 'bpm', menuKey: 'bpm-monitor',  menuPath: '/bpm/monitor', kind: 'page' },
  'bpm-analysis': { feature: 'bpm', menuKey: 'bpm-analysis', menuPath: '/bpm/analysis', kind: 'page' },

  // ─── 业务运营 ───
  'banks':   { feature: 'bank', menuKey: 'banks',   menuPath: '/banks/list', kind: 'group' },
  'banks-list':         { feature: 'bank', menuKey: 'banks-list',         menuPath: '/banks/list',         kind: 'page', showH5Link: true },
  'banks-transactions': { feature: 'bank', menuKey: 'banks-transactions', menuPath: '/banks/transactions', kind: 'page', showH5Link: true },

  'payments':   { feature: 'payment', menuKey: 'payments',   menuPath: '/payments/transactions', kind: 'group' },
  'payments-transactions':  { feature: 'payment', menuKey: 'payments-transactions',  menuPath: '/payments/transactions',  kind: 'page', showH5Link: true },
  'payments-channels':      { feature: 'payment', menuKey: 'payments-channels',      menuPath: '/payments/channels',      kind: 'page', showH5Link: true },
  'payments-rates':         { feature: 'payment', menuKey: 'payments-rates',         menuPath: '/payments/rates',         kind: 'page' },
  'payments-reconciliation':{ feature: 'payment', menuKey: 'payments-reconciliation',menuPath: '/payments/reconciliation',kind: 'page' },

  'tax':   { feature: 'tax', menuKey: 'tax',   menuPath: '/tax/rates', kind: 'group' },
  'tax-rates':      { feature: 'tax', menuKey: 'tax-rates',      menuPath: '/tax/rates',      kind: 'page', showH5Link: true },
  'tax-calculator': { feature: 'tax', menuKey: 'tax-calculator', menuPath: '/tax/calculator', kind: 'page', showH5Link: true },
  'tax-filings':    { feature: 'tax', menuKey: 'tax-filings',    menuPath: '/tax/filings',    kind: 'page', showH5Link: true },

  'dlc':   { feature: 'dlc', menuKey: 'dlc',   menuPath: '/dlc/levels', kind: 'group' },
  'dlc-levels':        { feature: 'dlc', menuKey: 'dlc-levels',        menuPath: '/dlc/levels',        kind: 'page', showH5Link: true },
  'dlc-transactions':  { feature: 'dlc', menuKey: 'dlc-transactions',  menuPath: '/dlc/transactions',  kind: 'page', showH5Link: true },
  'dlc-distributions': { feature: 'dlc', menuKey: 'dlc-distributions', menuPath: '/dlc/distributions', kind: 'page' },

  'dvsf':   { feature: 'dvsf', menuKey: 'dvsf',   menuPath: '/dvsf/pools', kind: 'group' },
  'dvsf-pools':   { feature: 'dvsf', menuKey: 'dvsf-pools',   menuPath: '/dvsf/pools',   kind: 'page' },
  'dvsf-records': { feature: 'dvsf', menuKey: 'dvsf-records', menuPath: '/dvsf/records', kind: 'page' },
  'dvsf-reports': { feature: 'dvsf', menuKey: 'dvsf-reports', menuPath: '/dvsf/reports', kind: 'page' },

  'legal':   { feature: 'legal', menuKey: 'legal',   menuPath: '/legal/compliance', kind: 'group' },
  'legal-compliance': { feature: 'legal', menuKey: 'legal-compliance', menuPath: '/legal/compliance', kind: 'page', showH5Link: true },
  'legal-contracts':  { feature: 'legal', menuKey: 'legal-contracts',  menuPath: '/legal/contracts',  kind: 'page', showH5Link: true },
  'legal-alerts':     { feature: 'legal', menuKey: 'legal-alerts',     menuPath: '/legal/alerts',     kind: 'page', showH5Link: true },

  // ─── 内容与媒体 ───
  'videos':   { feature: 'video', menuKey: 'videos',   menuPath: '/videos/list', kind: 'group' },
  'videos-list':       { feature: 'video', menuKey: 'videos-list',       menuPath: '/videos/list',       kind: 'page', showH5Link: true },
  'videos-comments':   { feature: 'video', menuKey: 'videos-comments',   menuPath: '/videos/comments',   kind: 'page' },
  'videos-categories': { feature: 'video', menuKey: 'videos-categories', menuPath: '/videos/categories', kind: 'page' },

  'media':   { feature: 'media', menuKey: 'media',   menuPath: '/media/list', kind: 'group' },
  'media-list':     { feature: 'media', menuKey: 'media-list',     menuPath: '/media/list',     kind: 'page', showH5Link: true },
  'media-schedule': { feature: 'media', menuKey: 'media-schedule', menuPath: '/media/schedule', kind: 'page', showH5Link: true },
  'media-analytics':{ feature: 'media', menuKey: 'media-analytics',menuPath: '/media/analytics',kind: 'page', showH5Link: true },

  'docs':   { feature: 'document', menuKey: 'docs',   menuPath: '/docs/list', kind: 'group' },
  'docs-list':       { feature: 'document', menuKey: 'docs-list',       menuPath: '/docs/list',       kind: 'page', showH5Link: true },
  'docs-versions':   { feature: 'document', menuKey: 'docs-versions',   menuPath: '/docs/versions',   kind: 'page' },
  'docs-categories': { feature: 'document', menuKey: 'docs-categories', menuPath: '/docs/categories', kind: 'page' },

  // ─── AI 电视新闻 ───
  'ai-tv':   { feature: 'aiTv', menuKey: 'ai-tv',   menuPath: '/ai-tv/dashboard', kind: 'group' },
  'ai-tv-dashboard':  { feature: 'aiTv', menuKey: 'ai-tv-dashboard',  menuPath: '/ai-tv/dashboard',  kind: 'page' },
  'ai-tv-humans':     { feature: 'aiTv', menuKey: 'ai-tv-humans',     menuPath: '/ai-tv/humans',     kind: 'page' },
  'ai-tv-sources':    { feature: 'aiTv', menuKey: 'ai-tv-sources',    menuPath: '/ai-tv/sources',    kind: 'page' },
  'ai-tv-articles':   { feature: 'aiTv', menuKey: 'ai-tv-articles',   menuPath: '/ai-tv/articles',   kind: 'page' },
  'ai-tv-schedule':   { feature: 'aiTv', menuKey: 'ai-tv-schedule',   menuPath: '/ai-tv/schedule',   kind: 'page' },
  'ai-tv-tts':        { feature: 'aiTv', menuKey: 'ai-tv-tts',        menuPath: '/ai-tv/tts-configs',kind: 'page' },
  'ai-tv-push':       { feature: 'aiTv', menuKey: 'ai-tv-push',       menuPath: '/ai-tv/pushes',     kind: 'page' },
  'ai-tv-assets':     { feature: 'aiTv', menuKey: 'ai-tv-assets',     menuPath: '/ai-tv/media-assets',kind: 'page' },

  // ─── AI 全球获客 ───
  'acquisition':   { feature: 'acquisition', menuKey: 'acquisition',   menuPath: '/acquisition/dashboard', kind: 'group' },
  'label-domestic': { menuKey: 'label-domestic', menuPath: '', kind: 'label' },
  'label-overseas': { menuKey: 'label-overseas', menuPath: '', kind: 'label' },
  'acq-dashboard':     { feature: 'acquisition', menuKey: 'acq-dashboard',     menuPath: '/acquisition/dashboard',     kind: 'page' },
  'acq-douyin':        { feature: 'acquisition', menuKey: 'acq-douyin',        menuPath: '/acquisition/douyin',        kind: 'page' },
  'acq-kuaishou':      { feature: 'acquisition', menuKey: 'acq-kuaishou',      menuPath: '/acquisition/kuaishou',      kind: 'page' },
  'acq-xiaohongshu':   { feature: 'acquisition', menuKey: 'acq-xiaohongshu',   menuPath: '/acquisition/xiaohongshu',   kind: 'page' },
  'acq-weixin-video':  { feature: 'acquisition', menuKey: 'acq-weixin-video',  menuPath: '/acquisition/weixin-video',  kind: 'page' },
  'acq-facebook':      { feature: 'acquisition', menuKey: 'acq-facebook',      menuPath: '/acquisition/facebook',      kind: 'page' },
  'acq-linkedin':      { feature: 'acquisition', menuKey: 'acq-linkedin',      menuPath: '/acquisition/linkedin',      kind: 'page' },
  'acq-google':        { feature: 'acquisition', menuKey: 'acq-google',        menuPath: '/acquisition/google',        kind: 'page' },
  'acq-whatsapp':      { feature: 'acquisition', menuKey: 'acq-whatsapp',      menuPath: '/acquisition/whatsapp',      kind: 'page' },
  'acq-tiktok':        { feature: 'acquisition', menuKey: 'acq-tiktok',        menuPath: '/acquisition/tiktok',        kind: 'page' },
  'acq-line':          { feature: 'acquisition', menuKey: 'acq-line',          menuPath: '/acquisition/line',          kind: 'page' },
  'acq-influencers':   { feature: 'acquisition', menuKey: 'acq-influencers',   menuPath: '/acquisition/influencers',   kind: 'page' },
  'acq-strategies':    { feature: 'acquisition', menuKey: 'acq-strategies',    menuPath: '/acquisition/strategies',    kind: 'page' },
  'acq-vmos':          { feature: 'acquisition', menuKey: 'acq-vmos',          menuPath: '/acquisition/vmos',          kind: 'page', showH5Link: true },

  // ─── 直播管理 ───
  'live':   { feature: 'live', menuKey: 'live',   menuPath: '/live/rooms', kind: 'group' },
  'live-rooms':     { feature: 'live', menuKey: 'live-rooms',     menuPath: '/live/rooms',     kind: 'page' },
  'live-wechat':    { feature: 'live', menuKey: 'live-wechat',    menuPath: '/live/wechat',    kind: 'page' },
  'live-douyin':    { feature: 'live', menuKey: 'live-douyin',    menuPath: '/live/douyin',    kind: 'page' },
  'live-kuaishou':  { feature: 'live', menuKey: 'live-kuaishou',  menuPath: '/live/kuaishou',  kind: 'page' },
  'live-analytics': { feature: 'live', menuKey: 'live-analytics', menuPath: '/live/analytics', kind: 'page' },

  // ─── 服务与支持 ───
  'orders':   { feature: 'order', menuKey: 'orders',   menuPath: '/orders/list', kind: 'group' },
  'orders-list':     { feature: 'order', menuKey: 'orders-list',     menuPath: '/orders/list',     kind: 'page' },
  'orders-tickets':  { feature: 'order', menuKey: 'orders-tickets',  menuPath: '/orders/tickets',  kind: 'page' },
  'orders-analytics':{ feature: 'order', menuKey: 'orders-analytics',menuPath: '/orders/analytics',kind: 'page' },

  'notifications':   { feature: 'notification', menuKey: 'notifications',   menuPath: '/notifications/list', kind: 'group' },
  'notifications-list':      { feature: 'notification', menuKey: 'notifications-list',      menuPath: '/notifications/list',      kind: 'page' },
  'notifications-templates': { feature: 'notification', menuKey: 'notifications-templates', menuPath: '/notifications/templates', kind: 'page' },
  'notifications-settings':  { feature: 'notification', menuKey: 'notifications-settings',  menuPath: '/notifications/settings',  kind: 'page' },

  // ─── 区块链 / DID ───
  'blockchain':   { feature: 'blockchain', menuKey: 'blockchain',   menuPath: '/blockchain/dashboard', kind: 'group' },
  'bc-deposit-service': { feature: 'blockchain', menuKey: 'bc-deposit-service', menuPath: '/blockchain/deposit-service', kind: 'page' },
  'bc-evidence':        { feature: 'blockchain', menuKey: 'bc-evidence',        menuPath: '/blockchain/evidence',        kind: 'page' },
  'bc-files':           { feature: 'blockchain', menuKey: 'bc-files',           menuPath: '/blockchain/files',           kind: 'page' },
  'bc-signing':         { feature: 'blockchain', menuKey: 'bc-signing',         menuPath: '/blockchain/signing',         kind: 'page' },
  'bc-reports':         { feature: 'blockchain', menuKey: 'bc-reports',         menuPath: '/blockchain/reports',         kind: 'page' },
  'bc-did':   { feature: 'did', menuKey: 'bc-did',   menuPath: '/did/list', kind: 'group' },

  'did-list':  { feature: 'did', menuKey: 'did-list',  menuPath: '/did/list',  kind: 'page', showH5Link: true },
  'did-issue': { feature: 'did', menuKey: 'did-issue', menuPath: '/did/issue', kind: 'page' },
  'did-cards': { feature: 'did', menuKey: 'did-cards', menuPath: '/did/cards', kind: 'page' },

  // ─── 注册管理 ───
  'registration':   { feature: 'company', menuKey: 'registration',   menuPath: '/registration/domestic', kind: 'group' },
  'reg-domestic':  { feature: 'company', menuKey: 'reg-domestic',  menuPath: '/registration/domestic',  kind: 'page', showH5Link: true },
  'reg-overseas':  { feature: 'company', menuKey: 'reg-overseas',  menuPath: '/registration/overseas',  kind: 'page', showH5Link: true },
  'reg-privacy':   { feature: 'company', menuKey: 'reg-privacy',   menuPath: '/registration/privacy',   kind: 'page' },
  'reg-contracts': { feature: 'company', menuKey: 'reg-contracts', menuPath: '/registration/contracts', kind: 'page' },
};

/** 反向索引：根据 feature 找所有 menuKey */
export function findMenuKeysByFeature(feature: FeatureKey): string[] {
  return Object.entries(MENU_BINDING)
    .filter(([, b]) => b.feature === feature)
    .map(([key]) => key);
}

/** 反向索引：根据 admin 路径找 menu binding */
export function findBindingByPath(path: string): MenuBinding | undefined {
  return Object.values(MENU_BINDING).find((b) => b.menuPath === path);
}
