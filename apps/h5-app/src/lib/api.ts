import axios from 'axios';

// 创建 axios 实例
const h5Api = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// 请求拦截器 - 自动附加 token + 语言偏好
h5Api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('access_token') || sessionStorage.getItem('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // 注入当前语言到请求头（后端 i18n 中间件读取）
    const locale = localStorage.getItem('wopc_locale') || 'zh-CN';
    config.headers['Accept-Language'] = locale;
    return config;
  },
  (error) => Promise.reject(error),
);

// 后端全局 TransformInterceptor 会把每个响应统一包一层
// { success, data, message, timestamp }（VMOS 等个别模块自己又手动包了一层
// { code, message, data } 在这层信封里面，形成双层嵌套）。这里统一解一层信封，
// 拿到的直接是业务数据；如果响应体不是这种信封形状（比如非 JSON 响应），原样返回。
const unwrap = <T = unknown>(res: any): T =>
  res && typeof res === 'object' && 'data' in res && ('success' in res || 'code' in res)
    ? (res.data as T)
    : (res as T);

// 响应拦截器 - 统一解包信封 + 统一错误处理
h5Api.interceptors.response.use(
  (response) => unwrap(response.data),
  (error) => {
    if (error.response?.status === 401) {
      const hadToken = !!(localStorage.getItem('access_token') || sessionStorage.getItem('access_token'));
      localStorage.removeItem('access_token');
      sessionStorage.removeItem('access_token');
      // 仅在“已登录会话过期”时跳转登录页；访客请求本就未携带 token，不应强制跳转（避免与演示模式下的 AuthGuard 冲突形成跳转循环）
      if (hadToken && window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  },
);

// DID/KYC/AiChat/VMOS 在信封内部又手动包了一层，上面的全局拦截器只解开外层信封，
// 这几个模块还需要再解一次内层包装，所以调用点上依然保留 .then(unwrap)。

export const h5 = {
  // 认证
  auth: {
    // 注意：这是后台管理员登录接口，h5-app 终端用户不应该用它登录（历史遗留的错误用法，
    // Login.tsx 之前默认填 admin/admin123 就是因为误用了这个接口）
    loginAdmin: (data: { username: string; password: string }) => h5Api.post('/auth/login', data),
    // h5-app 终端用户真正的登录方式：手机验证码登录
    sendLoginCode: (phone: string) => h5Api.post('/auth/sms/send-login-code', { phone }),
    loginByPhone: (data: { phone: string; code: string }) => h5Api.post('/auth/login-by-phone', data),
    logout: () => { localStorage.removeItem('access_token'); sessionStorage.removeItem('access_token'); },
    isLoggedIn: () => !!(localStorage.getItem('access_token') || sessionStorage.getItem('access_token')),
    // 注册相关
    sendRegisterCode: (phone: string) => h5Api.post('/auth/sms/send-code', { phone }),
    verifyCode: (data: { phone: string; code: string }) => h5Api.post('/sms/verify-code', data),
    register: (data: { phone: string; password: string; code: string; name?: string; inviteCode?: string }) => h5Api.post('/auth/register', data),
  },

  // 用户相关
  user: {
    profile: () => h5Api.get('/users/me'),
    updateProfile: (data: Record<string, unknown>) => h5Api.put('/users/me', data),
  },

  // DID 相关（后端手动二次包装，需 unwrap）
  did: {
    identity: () => h5Api.get('/did/me').then(unwrap),
    register: (data: Record<string, unknown>) => h5Api.post('/did/register', data).then(unwrap),
    credentials: () => h5Api.get('/did/my/credentials').then(unwrap),
    issueCredential: (data: Record<string, unknown>) => h5Api.post('/did/issue-credential', data).then(unwrap),
    bindWallet: (data: { address: string; signature: string; role?: string }) => h5Api.post('/did/bind-wallet', data).then(unwrap),
  },

  // 支付相关
  payment: {
    channels: () => h5Api.get('/payments/channels'),
    create: (data: Record<string, unknown>) => h5Api.post('/payments/transactions', data),
    history: (params?: Record<string, unknown>) => h5Api.get('/payments/transactions', { params }),
    walletSummary: () => h5Api.get('/payments/wallet/summary'),
    walletBalances: () => h5Api.get('/payments/wallet/balances'),
    withdraw: (data: Record<string, unknown>) => h5Api.post('/payments/withdraw', data),
    deposit: (data: Record<string, unknown>) => h5Api.post('/payments/deposit', data),
    exchangeRates: () => h5Api.get('/payments/rates'),
    stats: () => h5Api.get('/payments/stats'),
  },

  // 公司相关
  company: {
    my: () => h5Api.get('/companies/my'),
    register: (data: Record<string, unknown>) => h5Api.post('/companies', data),
    banks: () => h5Api.get('/banks/my'),
    // 海外公司注册申请（萨摩亚SPV等），落到 OverseasRegistration 表，
    // 跟基础的 company.register（Company表）是两个不同的东西：
    // OverseasRegistration = 申请/进度追踪，Company = 已经真实成立的公司实体
    jurisdictions: () => h5Api.get('/registration/overseas/jurisdictions'),
    myOverseasRegistrations: () => h5Api.get('/registration/overseas/my'),
    applyOverseas: (data: Record<string, unknown>) => h5Api.post('/registration/overseas/apply', data),
  },

  // 银行账户
  bank: {
    list: () => h5Api.get('/banks/my'),
    add: (data: Record<string, unknown>) => h5Api.post('/banks', data),
  },

  // AI 对话（后端手动二次包装，需 unwrap）
  ai: {
    chat: (agentId: string, message: string) =>
      h5Api.post('/ai/chat', { agentId, message }).then(unwrap),
    history: (agentId: string) =>
      h5Api.get('/ai/history', { params: { agentId } }).then(unwrap),
  },

  // 通知
  notification: {
    list: (params?: Record<string, unknown>) => h5Api.get('/notifications/my', { params }),
    // 后端只有单条已读接口，没有批量端点，这里用 Promise.all 扇出调用模拟批量
    markRead: (ids: string[]) => Promise.all(ids.map((id) => h5Api.put(`/notifications/${id}/read`))),
    markAllRead: () => h5Api.put('/notifications/read-all'),
  },

  // 文档
  document: {
    list: (category?: string) => h5Api.get('/documents/my', { params: category ? { category } : undefined }),
    download: (id: string) => h5Api.get(`/documents/${id}/download`),
  },

  // KYC（原先指向不存在的 /did/kyc/*，已改为真实的 /kyc/* 模块；返回体同样二次包装）
  kyc: {
    start: (data?: { levelName?: string; didId?: number }) => h5Api.post('/kyc/start', data ?? {}).then(unwrap),
    status: () => h5Api.get('/kyc/status').then(unwrap),
  },

  // 订单
  order: {
    // “我的待办工单”用个人视角接口，而不是管理员的 /orders/list
    list: (params?: Record<string, unknown>) => h5Api.get('/orders/my-orders', { params }),
    detail: (id: string) => h5Api.get(`/orders/${id}`),
    create: (data: Record<string, unknown>) => h5Api.post('/orders', data),
  },

  // 首页仪表盘（个人视角，不是管理端全局 KPI）
  dashboard: {
    stats: () => h5Api.get('/dashboard/me'),
    activities: () => h5Api.get('/dashboard/me/activities'),
  },

  // 税务计算器
  tax: {
    calculate: (data: Record<string, unknown>) => h5Api.post('/tax/calculate', data),
    rates: () => h5Api.get('/tax/rates'),
    structures: () => h5Api.get('/tax/structures'),
    filings: () => h5Api.get('/tax/filings'),
  },

  // 法务中心（Day3 前占位，后端暂未实现国家库/制裁筛查/合同生成）
  legal: {
    countries: () => h5Api.get('/legal/compliance/countries'),
    countryDetail: (code: string) => h5Api.get(`/legal/compliance/countries/${code}`),
    screen: (name: string) => h5Api.post('/legal/sanctions/screen', { name }),
    screenHistory: () => h5Api.get('/legal/sanctions/history'),
    generateContract: (data: Record<string, unknown>) => h5Api.post('/legal/contracts/generate', data),
    contractHistory: () => h5Api.get('/legal/contracts/history'),
  },

  // 视频中心
  video: {
    list: (params?: Record<string, unknown>) => h5Api.get('/videos/list', { params }),
    detail: (id: string) => h5Api.get(`/videos/${id}`),
    comments: (videoId: string) => h5Api.get(`/videos/${videoId}/comments`),
    related: (id: string) => h5Api.get(`/videos/${id}/related`),
    categories: () => h5Api.get('/videos/categories'),
  },

  // 自媒体中心
  media: {
    stats: () => h5Api.get('/media/stats'),
    posts: (params?: Record<string, unknown>) => h5Api.get('/media/list', { params }),
    platforms: () => h5Api.get('/media/platforms'),
    analytics: (params?: Record<string, unknown>) => h5Api.get('/media/analytics', { params }),
    publish: (data: Record<string, unknown>) => h5Api.post('/media/publish', data),
  },

  // DLC等级系统（profile/privileges/tasks 为 Day3 新增，暂未实现）
  dlc: {
    profile: () => h5Api.get('/dlc/profile'),
    levels: () => h5Api.get('/dlc/levels'),
    privileges: () => h5Api.get('/dlc/privileges'),
    tasks: () => h5Api.get('/dlc/tasks'),
    upgradeTask: (taskId: string) => h5Api.post(`/dlc/tasks/${taskId}/complete`),
    transactions: (params?: Record<string, unknown>) => h5Api.get('/dlc/transactions', { params }),
  },

  // AI电子名片（Day2 会替换为专为 h5-app 设计的“我的名片”路由，当前占位）
  card: {
    my: () => h5Api.get('/cards/my'),
    collection: (params?: Record<string, unknown>) => h5Api.get('/cards/collection', { params }),
    generate: (data: Record<string, unknown>) => h5Api.post('/cards/generate', data),
    exchange: (cardId: string) => h5Api.post(`/cards/${cardId}/exchange`),
    removeFromCollection: (cardId: string) => h5Api.delete(`/cards/collection/${cardId}`),
    update: (data: Record<string, unknown>) => h5Api.put('/cards/my', data),
  },

  // 发现页（Day3 新增，当前后端不存在）
  discover: {
    news: () => h5Api.get('/discover/news'),
    tourism: () => h5Api.get('/discover/tourism'),
    liveSchedule: () => h5Api.get('/discover/live-schedule'),
    videos: () => h5Api.get('/discover/videos'),
    proposals: () => h5Api.get('/discover/proposals'),
    recommendations: () => h5Api.get('/discover/recommendations'),
  },

  // 服务页（Day3 新增，当前后端不存在）
  services: {
    packages: () => h5Api.get('/services/packages'),
    documents: () => h5Api.get('/services/documents'),
    faqs: () => h5Api.get('/services/faqs'),
    paymentChannels: () => h5Api.get('/services/payment-channels'),
    transactions: (params?: Record<string, unknown>) => h5Api.get('/services/transactions', { params }),
    bankModes: () => h5Api.get('/services/bank-modes'),
    partnerBanks: () => h5Api.get('/services/partner-banks'),
    submitOrder: (data: Record<string, unknown>) => h5Api.post('/services/orders', data),
  },

  // AI大脑
  aiBrain: {
    agents: () => h5Api.get('/ai/agents'),
    stats: () => h5Api.get('/ai/stats'),
    quickQuestions: () => h5Api.get('/ai/quick-questions'),
  },

  // VMOS 云手机（后端手动二次包装，需 unwrap）
  vmos: {
    devices: {
      list: (params?: Record<string, string>) =>
        h5Api.get('/vmos/devices', { params }).then(unwrap),
      detail: (id: string) => h5Api.get(`/vmos/devices/${id}`).then(unwrap),
      start: (id: string) => h5Api.post(`/vmos/devices/${id}/start`).then(unwrap),
      stop: (id: string) => h5Api.post(`/vmos/devices/${id}/stop`).then(unwrap),
      reboot: (id: string) => h5Api.post(`/vmos/devices/${id}/reboot`).then(unwrap),
    },
    status: () => h5Api.get('/vmos/status').then(unwrap),
    consoleUrl: () => h5Api.get('/vmos/console-url').then(unwrap),
  },

  // 获客平台目录（真实数据，来自内容营销线索采集模块；注意：这里只有「支持哪些平台」是真实的，
  // 具体的浏览/点击/转化统计后端没有对应数据源，VmosCloud.tsx 里那部分数值仍是占位）
  acquisitionPlatforms: () => h5Api.get('/acquisition/platforms').then(unwrap),
};

export default h5Api;
