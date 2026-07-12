# WOPC H5 多语言国际化 (i18n) 设计文档

> **版本**: v1.0 | **日期**: 2026-06-19 | **状态**: 待审核
> **基于真实代码审查** — 所有问题均来自对后端API + 前端H5的逐文件排查

---

## 一、需求决策记录

| 决策项 | 结论 |
|--------|------|
| V1支持语言 | **zh-CN(简中)** + **en-US(英文)** |
| V2扩展语言 | sm(萨摩亚语) / ja(日语) / ko(韩语) / zh-TW(繁中) |
| 翻译范围 | **全套**: UI文案 + 动态内容 + 法律文件 + AI对话语言匹配 |
| 切换方式 | **双入口**: 首次启动引导页 + 顶栏地球图标随时切换 |
| 后端策略 | **混合模式**: 前端管UI文案，后端按lang返回动态内容 |
| 萨摩亚语方案 | V1不做，V2用AI翻译(DeepSeek)+人工校对 |

---

## 二、后端现状审计（真实代码发现）

### 2.1 数据库层 — User模型缺少语言字段

**文件**: `apps/api/prisma/schema.prisma` L65-115

**问题**: User 模型 **没有** `language` / `locale` / `lang` 字段！

```prisma
// 当前 User 模型 (L65-115)
model User {
  id              Int       @id @default(autoincrement())
  openId          String    @unique
  phone           String?   @unique
  email           String?   @unique
  password        String?
  name            String
  // ... 其他字段 ...
  // ❌ 缺少: language  String  @default("zh-CN")
}
```

**必须修改**:
```prisma
model User {
  // ... 现有字段保持不变 ...
  language        String    @default("zh-CN")  // 新增：用户首选语言
  // ...
}
```

### 2.2 已有语言字段的模型（好消息）

以下3个模型已有 `language` 字段（默认值都是 `"zh-CN"`）：

| 模型 | 字段位置 | 默认值 |
|------|----------|--------|
| `AiTvTtsConfig` | L1598 | `"zh-CN"` |
| `AcquisitionTemplate` | L1465 | `"zh-CN"` |
| `RegistrationContractTemplate` | L1979 | `"zh-CN"` |

这些模型的多语言改造基础已具备。

### 2.3 Auth服务 — 全部硬编码中文错误消息

**文件**: `apps/api/src/modules/auth/auth.service.ts`

| 行号 | 当前代码 | 问题 |
|------|----------|------|
| L26,30 | `'用户名或密码错误'` | ❌ 硬编码中文 |
| L98 | `'已退出登录'` | ❌ 硬编码中文 |
| L171 | `'验证码错误或已过期'` | ❌ 硬编码中文 |
| L179 | `'该手机号已注册'` | ❌ 硬编码中文 |

**Login 返回结构** (L49-63) — 缺少 `language` 字段:
```typescript
return {
  token,
  user: {
    id, username, email, name, avatar,
    roleId, roleCode, roleName, permissions, lastLoginAt,
    // ❌ 缺少: language: user.language
  },
};
```

**Wallet Login 返回** (L152-163) — 同样缺少 `language`
**Register 返回** (L226-239) — 同样缺少 `language`

### 2.4 SMS短信服务 — 硬编码中文 + 单模板

**文件**: `apps/api/src/modules/sms/sms.service.ts`

| 行号 | 当前代码 | 问题 |
|------|----------|------|
| L31 | `'手机号格式不正确'` | ❌ 硬编码中文 |
| L40 | `'操作过于频繁，请60秒后重试'` | ❌ 硬编码中文 |
| L47 | `'今日发送次数已达上限，请明天再试'` | ❌ 硬编码中文 |
| L75 | `'短信发送失败，请稍后重试'` | ❌ 硬编码中文 |
| L79 | `'验证码已发送'` | ❌ 硬编码中文 |
| L107 | `ALIYUN_SMS_TEMPLATE_CODE` | ❌ 只有1个模板CODE，无多语言切换 |

**SMS 模板问题**: 当前只有1个阿里云模板CODE (`ALIYUN_SMS_TEMPLATE_CODE`)，需要支持：
- 中文模板: `SMS_TEMPLATE_ZH` → `您的验证码为${code}，5分钟内有效。`
- 英文模板: `SMS_TEMPLATE_EN` → `Your verification code is ${code}, valid for 5 minutes.`

### 2.5 AI聊天服务 — 最严重的问题

**文件**: `apps/api/src/modules/ai/ai.service.ts` (1371行)

#### 5.1 System Prompt 全部硬编码中文

| 方法 | 行号 | 当前代码 | 问题 |
|------|------|----------|------|
| `streamChat()` | L471 | `` `你是${agent.name}，一个专业的${agent.role}。` `` | ❌ 中文 |
| `streamChatGenerator()` | L719 | 同上 | ❌ 中文 |
| `callLlmWithAgent()` | L1052 | 同上 | ❌ 中文 |

#### 5.2 chat() 方法签名无语言参数

```typescript
// L292-297 当前签名
async chat(
  agentId?: string | number,
  message?: string,
  sessionId?: string | number,
  userId?: number,
)  // ❌ 缺少: language?: string = 'zh-CN'
```

#### 5.3 文本处理方法的中文Prompt

| 方法 | 行号 | Prompt内容 |
|------|------|-----------|
| `rewriteArticle()` | L864-868 | 4个style prompt全部中文（正式/口语/专业/吸引）|
| `summarizeText()` | L942 | `'你是一个文本摘要专家。请将用户输入的文本精简摘要...'` |
| `translateText()` | L969 | `'你是一个专业翻译。请将用户输入的文本翻译为${targetLang}...'` |
| `generateMockResponse()` | L1337-1370 | 所有Mock响应全部中文（财务顾问/法务顾问/注册专员/支付专家）|

#### 5.4 AI Agent 数据库模型

**文件**: `schema.prisma` L380-400

```prisma
model AiAgent {
  systemPrompt String   // ← 这个字段存的是中文prompt
  // ❌ 没有 systemPromptEn / systemPromptZh 分离字段
}
```

**解决方案**: 不改数据库字段，而是在调用时动态注入语言指令到 system prompt 前面。

### 2.6 中间件层 — 完全缺失

**当前状态**:
- ❌ 无 Accept-Language 解析中间件
- ❌ 无 locale 注入装饰器
- ❌ 无 `@ApiHeader({ name: 'Accept-Language' })` Swagger 定义
- ❌ 无 `X-WOPC-Locale` 自定义头处理

### 2.7 环境变量 — 无i18n相关配置

**文件**: `apps/api/.env` 和 `.env.production.template`

**当前缺失的配置项**:
```
# 缺失:
I18N_DEFAULT_LANGUAGE=zh-CN
I18N_SUPPORTED_LANGUAGES=zh-CN,en-US
I18N_COOKIE_NAME=wopc_locale
I18N_FALLBACK_TO_DEFAULT=true
```

---

## 三、技术方案

### 3.1 技术选型：vue-i18n@9 (前端) + NestJS I18n Module (后端)

#### 前端 H5

```
依赖:
  vue-i18n@9                    # Vue3 官方i18n方案
  (无需额外插件，vue-i18n自带 lazy-loading)
```

**选型理由**:
- Vue 3 Composition API 原生支持 `useI18n()`
- 支持按需懒加载语言包（APK不臃肿）
- 支持 ICU MessageFormat（复数/变量插值）
- TypeScript 类型安全 `$t()`
- 社区最大，与 shadcn/ui + Vue3 完美兼容

#### 后端 API

```
依赖:
  nestjs-i18n                   # NestJS 官方i18n模块（可选）
  或: 自建轻量 I18nMiddleware     # 更可控，避免引入重依赖
```

**推荐**: 自建轻量中间件（~100行），原因：
- 我们只需要解析 `Accept-Language` 头并注入到 request 对象
- 不需要复杂的 resolver/decorator 体系
- 避免nestjs-i18n的JSON文件加载机制与我们现有ConfigService冲突
- 更容易与现有的 Prisma + SQLite 架构集成

### 3.2 前端文件结构设计

```
apps/h5-app/src/
├── locales/
│   ├── index.ts                      # i18n实例创建 + vue-i18n插件注册
│   ├── zh-CN.json                    # 简体中文 (~300条key)
│   └── en-US.json                    # English (~300条key)
├── components/
│   └── layout/
│       ├── TopBar.tsx                # [修改] + 语言切换按钮 🌐
│       └── LanguageSwitcher.tsx      # [新建] 语言选择下拉组件
├── pages/
│   ├── LanguageGuide.tsx             # [新建] 首次启动语言引导页
│   └── ... (所有页面 $t() 替换)
├── lib/
│   ├── api.ts                        # [修改] 拦截器注入 Accept-Language
│   └── store.ts                      # [修改] + locale state
└── App.tsx                           # [修改] + 引导页路由逻辑
```

### 3.3 语言包 JSON 结构

```json
{
  "common": {
    "confirm": "确认",
    "cancel": "取消",
    "save": "保存",
    "delete": "删除",
    "loading": "加载中...",
    "success": "操作成功",
    "error": "操作失败",
    "retry": "重试",
    "noData": "暂无数据",
    "loadMore": "加载更多"
  },
  "nav": {
    "home": "首页",
    "discover": "发现",
    "services": "服务",
    "ai": "AI大脑",
    "profile": "我的"
  },
  "auth": {
    "login": "登录",
    "register": "注册",
    "phone": "手机号",
    "password": "密码",
    "smsCode": "验证码",
    "sendCode": "发送验证码",
    "codeSent": "验证码已发送",
    "loginDesc": "WOPC Samoa 创业家管理平台",
    "orUse": "或使用以下方式",
    "walletLogin": "钱包登录",
    "forgotPassword": "忘记密码？",
    "noAccount": "没有账号？",
    "hasAccount": "已有账号？",
    "goRegister": "立即注册",
    "goLogin": "去登录",
    "agreeTerms": "注册即表示同意",
    "termsOfService": "《服务条款》",
    "and": "和",
    "privacyPolicy": "《隐私政策》"
  },
  "guide": {
    "title": "选择您的语言 / Select Your Language",
    "subtitle": "WOPC Samoa Entrepreneur Platform",
    "continue": "开始使用",
    "welcome": "欢迎来到 WOPC Samoa"
  },
  "home": {
    "greeting": "你好，{name}",
    "search": "搜索服务...",
    "quickActions": "快捷操作",
    "recentServices": "最近使用",
    "notifications": "通知",
    "messages": "消息"
  },
  "company": {
    "title": "公司管理",
    "domestic": "国内注册",
    "overseas": "海外注册",
    "samoaSpv": "萨摩亚SPV",
    "hongKong": "香港公司",
    "bvi": "BVI公司",
    "status": "状态",
    "active": "运营中",
    "pending": "审核中",
    "suspended": "已暂停"
  },
  "kyc": {
    "title": "身份认证",
    "unverified": "未认证",
    "pending": "审核中",
    "verified": "已通过",
    "rejected": "已拒绝",
    "uploadDoc": "上传证件",
    "passport": "护照",
    "idCard": "身份证",
    "selfie": "人脸照片"
  },
  "payment": {
    "title": "支付中心",
    "balance": "余额",
    "recharge": "充值",
    "withdraw": "提现",
    "transactions": "交易记录",
    "channels": "支付方式"
  },
  "ai": {
    "title": "AI大脑",
    "chat": "对话",
    "agents": "智能体",
    "financialAdvisor": "财务顾问",
    "legalAdvisor": "法务顾问",
    "registrationSpecialist": "注册专员",
    "paymentExpert": "支付专家",
    "placeholder": "输入您的问题...",
    "thinking": "思考中...",
    "error": "AI暂时不可用"
  },
  "tax": {
    "title": "税务计算器",
    "corporateTax": "企业所得税",
    "vat": "增值税/VAT",
    "withholdingTax": "预提税",
    "calculate": "计算",
    "result": "结果"
  },
  "legal": {
    "title": "法务中心",
    "contracts": "合同管理",
    "compliance": "合规检查",
    "templates": "模板库",
    "sign": "签署"
  },
  "video": {
    "title": "视频中心",
    "play": "播放",
    "like": "点赞",
    "share": "分享",
    "comment": "评论",
    "subscribe": "订阅"
  },
  "profile": {
    "title": "个人中心",
    "editProfile": "编辑资料",
    "settings": "设置",
    "logout": "退出登录",
    "myCompanies": "我的公司",
    "myDocuments": "我的文档",
    "didIdentity": "DID身份"
  },
  "settings": {
    "title": "设置",
    "language": "语言",
    "notification": "通知",
    "security": "安全",
    "about": "关于",
    "version": "版本"
  },
  "errors": {
    "networkError": "网络异常，请检查连接",
    "serverError": "服务器繁忙，请稍后重试",
    "notFound": "资源不存在",
    "unauthorized": "登录已过期，请重新登录",
    "forbidden": "没有权限执行此操作",
    "phoneFormat": "手机号格式不正确",
    "codeExpired": "验证码已过期",
    "codeError": "验证码错误",
    "phoneExists": "该手机号已注册",
    "rateLimit": "操作过于频繁，请稍后再试"
  }
}
```

---

## 四、核心流程设计

### 4.1 首次启动语言引导流程

```
APP 启动 (App.vue / main.ts)
  │
  ├─ 读取 localStorage('wopc_locale')
  │   ├─ 有值 → 设置 i18n.locale = 该值
  │   │       → <html lang="xx">
  │   │       → 正常渲染 Home/Login
  │   │
  │   └─ 无值 → 显示 LanguageGuide 页面（全屏覆盖）
  │       ├─ 显示国旗+语言名列表
  │       │   🇨🇳 简体中文    🇺🇸 English
  │       │
  │       ├─ 用户选择语言
  │       │   → localStorage('wopc_locale', 'zh-CN')
  │       │   → Pinia store.locale = 'zh-CN'
  │       │   → <html lang="zh-CN">
  │       │   → API Header 注入 Accept-Language: zh-CN
  │       │
  │       └─ 点击"开始使用" → router.push('/login') or '/home')
```

### 4.2 顶栏语言切换流程

```
TopBar 右侧 🌐 按钮 (LanguageSwitcher 组件)
  │
  ├─ 点击展开下拉面板
  │   ┌──────────────────────┐
  │   │ 🇨🇳 简体中文    ✓  │  ← 当前选中
  │   │ 🇺🇸 English        │
  │   │ 🇯🇵 日本語 (V2)    │  ← 灰色不可用
  │   │ 🇰🇷 한국어 (V2)    │
  │   └──────────────────────┘
  │
  ├─ 选择新语言 (如 English)
  │   → i18n.global.locale = 'en-US'      // 即时刷新所有UI
  │   → localStorage('wopc_locale', 'en-US')  // 持久化
  │   → <html lang="en-US">              // SEO更新
  │   → PUT /api/users/profile { language: 'en-US' }  // 同步到后端
  │   → API拦截器自动更新 Accept-Language 头
  │
  └─ 下次请求自动携带新语言头
```

### 4.3 语言偏好持久化层级

```
优先级链: 用户手动选择 > 浏览器检测 > 默认(zh-CN)

层级说明:
┌─────────────────────────────────────────────────┐
│  Level 1: localStorage('wopc_locale')           │  ← 主存储（跨会话持久）
│  Level 2: Pinia store.locale                    │  ← 运行时响应式状态
│  Level 3: API Request Header Accept-Language    │  ← 后端请求自动携带
│  Level 4: <html lang="xx">                     │  ← SEO + 屏幕阅读器
│  Level 5: DB User.language 字段                 │  ← 服务端持久（登录后同步）
└─────────────────────────────────────────────────┘
```

---

## 五、后端API改造清单（按真实代码逐项）

### 5.1 必须修改的文件清单

| # | 文件路径 | 改动类型 | 说明 |
|---|---------|---------|------|
| B1 | `prisma/schema.prisma` L65 | **新增字段** | User 加 `language String @default("zh-CN")` |
| B2 | `src/common/i18n.middleware.ts` | **新建** | Accept-Language 解析中间件 (~80行) |
| B3 | `src/main.ts` | **修改** | 注册 I18nMiddleware 到全局 |
| B4 | `src/modules/auth/auth.service.ts` | **修改6处** | 错误消息i18n + 返回user.language |
| B5 | `src/modules/auth/auth.controller.ts` | **修改** | 加 @ApiHeader Accept-Language 装饰器 |
| B6 | `src/modules/sms/sms.service.ts` | **修改5处** | 错误消息i18n + 双模板CODE |
| B7 | `src/modules/ai/ai.service.ts` | **修改8处** | chat加language参数 + prompt注入 + mock多语言 |
| B8 | `.env` + `.env.production.template` | **修改** | 加I18N相关配置项 |
| B9 | `src/modules/users/users.controller.ts` | **修改** | 加 PUT /users/language 接口 |
| B10 | `src/modules/system/system.controller.ts` | **修改** | GET /supported-languages 接口 |

### 5.2 B1: Prisma Schema 改动

```diff
 model User {
   id              Int       @id @default(autoincrement())
   openId          String    @unique
   phone           String?   @unique
   email           String?   @unique
   password        String?
   name            String
+  language        String    @default("zh-CN")  // 用户首选语言
   avatar          String?
   dlcLevel        Int       @default(1)
   // ... 其余字段不变 ...
 }
```

迁移命令: `npx prisma migrate dev --name add_user_language_field`

### 5.3 B2: I18n Middleware 设计

```typescript
// src/common/i18n.middleware.ts (~80行)
import { Injectable, NestMiddleware } from '@nestjs/common';
import { Request, Response, NextFunction } from 'express';

declare global {
  namespace Express {
    interface Request {
      /** 当前请求的语言 (从 Accept-Language 头解析) */
      userLanguage: string;
      /** 支持的语言列表 */
      supportedLanguages: string[];
    }
  }
}

const SUPPORTED_LANGUAGES = ['zh-CN', 'en-US'];
const DEFAULT_LANGUAGE = 'zh-CN';

@Injectable()
export class I18nMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const acceptLang = req.headers['accept-language'] || '';
    const queryLang = req.query.lang as string;

    // 优先级: query参数 > header > 默认
    let lang = DEFAULT_LANGUAGE;
    if (queryLang && SUPPORTED_LANGUAGES.includes(queryLang)) {
      lang = queryLang;
    } else if (acceptLang) {
      // 解析 "zh-CN,en-US;q=0.9" 格式
      const preferred = acceptLang
        .split(',')
        .map(s => s.split(';')[0].trim())
        .find(l => SUPPORTED_LANGUAGES.includes(l));
      if (preferred) lang = preferred;
    }

    req.userLanguage = lang;
    req.supportedLanguages = SUPPORTED_LANGUAGES;
    next();
  }
}
```

### 5.4 B4: Auth Service 改动细节

```typescript
// auth.service.ts 改动点:

// 1. 登录返回增加 language (L49-63)
return {
  token,
  user: {
    // ... 现有字段 ...
+   language: user.language || 'zh-CN',  // 新增
  },
};

// 2. 错误消息改为根据 req.userLanguage 选择 (需要注入request)
// 方案A: 使用 I18n_ERROR_MAP
const I18N_ERRORS: Record<string, Record<string, string>> = {
  'INVALID_CREDENTIALS': {
    'zh-CN': '用户名或密码错误',
    'en-US': 'Invalid username or password',
  },
  'CODE_EXPIRED': {
    'zh-CN': '验证码错误或已过期',
    'en-US': 'Verification code is invalid or expired',
  },
  'PHONE_EXISTS': {
    'zh-CN': '该手机号已注册',
    'en-US': 'This phone number is already registered',
  },
  // ... 更多
};
```

### 5.5 B6: SMS Service 双模板

```typescript
// sms.service.ts 改动:

// 新增: 根据语言选择模板CODE
private getSmsTemplateCode(language: string): string {
  const templates: Record<string, string> = {
    'zh-CN': this.configService.get<string>('ALIYUN_SMS_TEMPLATE_CODE_ZH'),
    'en-US': this.configService.get<string>('ALIYUN_SMS_TEMPLATE_CODE_EN'),
  };
  return templates[language] || this.configService.get<string>('ALIYUN_SMS_TEMPLATE_CODE');
}

// sendCode() 方法签名改为:
async sendCode(phone: string, scene: string = 'register', language: string = 'zh-CN'): Promise<...>
```

**对应 .env 新增**:
```
# 中文验证码模板
ALIYUN_SMS_TEMPLATE_CODE_ZH=SMS_123456789
# 英文验证码模板
ALIYUN_SMS_TEMPLATE_CODE_EN=SMS_987654321
```

### 5.6 B7: AI Service 语言适配（最关键）

```typescript
// ai.service.ts 改动:

// 1. chat() 方法签名增加 language 参数
async chat(
  agentId?: string | number,
  message?: string,
  sessionId?: string | number,
  userId?: number,
+ language?: string,  // 新增: 'zh-CN' | 'en-US'
) {

// 2. 在 callLlmWithAgent() 中注入语言指令到 system prompt
private async callLlmWithAgent(agent, message, userId, language = 'zh-CN') {
  // 语言指令映射
  const LANGUAGE_INSTRUCTIONS: Record<string, string> = {
    'zh-CN': `\n\n【重要】请始终使用简体中文回答用户的问题。你是WOPC Samoa平台的${agent.role}。`,
    'en-US': `\n\n[IMPORTANT] Always respond in English. You are the ${agent.role} for WOPC Samoa platform.`,
  };

  const basePrompt = agent.systemPrompt || `你是${agent.name}，一个专业的${agent.role}。`;
  const langInstruction = LANGUAGE_INSTRUCTIONS[language] || LANGUAGE_INSTRUCTIONS['zh-CN'];
+ const systemPrompt = basePrompt + langInstruction;  // 拼接语言指令

  // ... 其余不变
}

// 3. generateMockResponse() 增加英文版
private generateMockResponse(agentName, userMessage, agentRole, language = 'zh-CN') {
  if (language !== 'zh-CN') {
    return this.generateMockResponseEn(agentName, userMessage, agentRole);
  }
  // ... 现有中文mock逻辑不变 ...
}

private generateMockResponseEn(agentName, userMessage, agentRole): string {
  const responses: Record<string, string[]> = {
    default: [
      `Received your message: "${userMessage}"\n\nI'm ${agentName}, analyzing your request. For more details, please share your specific needs.`,
      // ...
    ],
    'Financial Advisor': [
      `Based on your financial data, I recommend routing Singapore subsidiary profits to Samoa SPV to leverage zero-tax benefits. Regarding "${userMessage}", estimated annual tax savings ~$45,000.`,
      // ...
    ],
    // ... 英文版所有角色 ...
  };
  // ...
}
```

### 5.7 B9: 用户语言偏好接口

```
PUT /api/users/language
Authorization: Bearer {token}
Content-Type: application/json

Request Body:
{ "language": "en-US" }

Response (200):
{ "success": true, "message": "Language preference updated", "data": { "language": "en-US" } }
```

### 5.10 B10: 支持语言列表接口

```
GET /api/system/supported-languages

Response (200):
{
  "default": "zh-CN",
  "languages": [
    { "code": "zh-CN", "name": "简体中文", "nativeName": "简体中文", "flag": "🇨🇳", "active": true },
    { "code": "en-US", "name": "English", "nativeName": "English", "flag": "🇺🇸", "active": true },
    { "code": "sm", "name": "Samoan", "nativeName": "Gagana Samoa", "flag": "🇼🇸", "active": false },
    { "code": "ja", "name": "日本語", "nativeName": "日本語", "flag": "🇯🇵", "active": false },
    { "code": "ko", "name": "한국어", "nativeName": "한국어", "flag": "🇰🇷", "active": false },
    { "code": "zh-TW", "name": "繁體中文", "nativeName": "繁體中文", "flag": "🇹🇼", "active": false },
  ]
}
```

---

## 六、前端H5改造清单

### 6.1 必须修改的前端文件

| # | 文件 | 改动类型 | 工作量估计 |
|---|------|---------|-----------|
| F1 | `package.json` | **新增依赖** | `vue-i18n@9` |
| F2 | `locales/index.ts` | **新建** | i18n实例 + 插件注册 (~40行) |
| F3 | `locales/zh-CN.json` | **新建** | 中文语言包 (~300条key) |
| F4 | `locales/en-US.json` | **新建** | 英文语言包 (~300条key) |
| F5 | `main.tsx` | **修改** | 注册 i18n 插件 |
| F6 | `lib/api.ts` | **修改** | axios拦截器注入 Accept-Language |
| F7 | `components/layout/TopBar.tsx` | **修改** | + 语言切换按钮 |
| F8 | `components/layout/LanguageSwitcher.tsx` | **新建** | 语言选择下拉组件 (~120行) |
| F9 | `pages/LanguageGuide.tsx` | **新建** | 首次启动引导页 (~150行) |
| F10 | `App.tsx` | **修改** | 引导页路由逻辑 |
| F11-F35 | **25个页面文件** | **修改** | 硬编码中文 → $t() 替换 (每个页面15-60处) |

### 6.2 F2: i18n 入口文件

```typescript
// locales/index.ts
import { createI18n } from 'vue-i18n';
import zhCN from './zh-CN.json';
import enUS from './en-US.json';

const i18n = createI18n({
  legacy: false,           // 使用 Composition API
  locale: 'zh-CN',         // 默认语言
  fallbackLocale: 'zh-CN', // 回退语言
  messages: {
    'zh-CN': zhCN,
    'en-US': enUS,
  },
});

export default i18n;
```

### 6.3 F6: API 拦截器改动

```typescript
// lib/api.ts - 在 axios 实例中添加:

import { useI18n } from 'vue-i18n';  // 或直接读localStorage

// 请求拦截器
api.interceptors.request.use((config) => {
  const locale = localStorage.getItem('wopc_locale') || 'zh-CN';
  config.headers['Accept-Language'] = locale;
  config.headers['X-WOPC-Locale'] = locale;
  return config;
});
```

### 6.4 页面改造示例

```tsx
// 改造前 (Home.tsx):
<h1 className="text-xl font-bold">首页</h1>
<p>搜索服务...</p>
<button>立即注册</button>

// 改造后:
<script setup lang="ts">
import { useI18n } from 'vue-i18n';
const { t } = useI18n();
</script>

<template>
  <h1 class="text-xl font-bold">{{ t('nav.home') }}</h1>
  <p>{{ t('home.search') }}</p>
  <button>{{ t('auth.goRegister') }}</button>
</template>
```

---

## 七、法律文档多语言策略

### 7.1 存储结构

```
docs/legal/
├── terms/
│   ├── terms_zh-CN.md          # 中文版服务条款
│   └── terms_en-US.md          # English Terms of Service
├── privacy/
│   ├── privacy_zh-CN.md        # 中文隐私政策
│   └── privacy_en-US.md        # English Privacy Policy
├── kyc/
│   ├── kyml_zh-CN.pdf          # KYC指南(中文)
│   └── kyml_en-US.pdf          # KYC Guide (English)
└── contracts/
    ├── incorporation_zh-CN.md   # 注册协议(中文)
    └── incorporation_en-US.md   # Incorporation Agreement (EN)
```

### 7.2 API 接口

```
GET /api/legal/documents/:docType?lang=en-US
→ 返回 { url: "https://.../terms_en-US.md", language: "en-US" }

GET /api/legal/templates/:type?lang=en-US
→ 返回 { content: "...", language: "en-US" }
```

### 7.3 合同生成多语言

`RegistrationContractTemplate` 已有 `language` 字段(L1979)，只需：
1. 为每种合同类型创建 zh-CN 和 en-US 两套模板
2. 用户创建合同时根据 `User.language` 自动匹配模板
3. AI生成合同内容时在prompt中指定目标语言

---

## 八、实施分阶段计划

### Phase 1: 基础设施 + UI文案（核心，必须先做）

| 步骤 | 内容 | 涉及文件 | 前置条件 |
|------|------|---------|---------|
| 1.1 | 安装 vue-i18n@9 | package.json | 无 |
| 1.2 | 创建 locales/ 目录 + index.ts + zh-CN.json + en-US.json | F2-F4 | 1.1 |
| 1.3 | main.tsx 注册 i18n 插件 | main.tsx | 1.2 |
| 1.4 | 创建 LanguageGuide 引导页 | F9 | 1.2 |
| 1.5 | 创建 LanguageSwitcher 组件 | F8 | 1.2 |
| 1.6 | TopBar 加语言切换按钮 | F7 | 1.5 |
| 1.7 | App.tsx 加引导页路由判断 | F10 | 1.4 |
| 1.8 | api.ts 拦截器注入 Accept-Language | F6 | 1.2 |
| 1.9 | **25个页面逐一替换** 硬编码中文 → $t() | F11-F35 | 1.2 |
| 1.10 | 前端自测：切换语言验证所有页面 | 手动测试 | 1.9 |

### Phase 2: 后端API配合

| 步骤 | 内容 | 涉及文件 | 前置条件 |
|------|------|---------|---------|
| 2.1 | Prisma migrate 加 User.language 字段 | schema.prisma | 无 |
| 2.2 | 创建 I18nMiddleware | B2 | 无 |
| 2.3 | main.ts 注册全局中间件 | B3 | 2.2 |
| 2.4 | Auth service 错误消息i18n + 返回language | B4 | 2.1 |
| 2.5 | Auth controller 加 Swagger @ApiHeader | B5 | 2.4 |
| 2.6 | SMS service 错误消息i18n + 双模板 | B6 | 2.3 |
| 2.7 | AI service chat() 加language + prompt注入 | B7 | 2.3 |
| 2.8 | Users controller 加 PUT /language 接口 | B9 | 2.1 |
| 2.9 | System controller 加 GET /languages 接口 | B10 | 无 |
| 2.10 | .env 加 I18N 配置项 | B8 | 无 |
| 2.11 | 后端联调：前端切语言 → 后端返回对应语言 | 集成测试 | Phase 1 完成 |

### Phase 3: 动态内容 + AI + 法律文档

| 步骤 | 内容 | 涉及文件 | 前置条件 |
|------|------|---------|---------|
| 3.1 | 法律文档创建中英双版本 | docs/legal/* | Phase 2 |
| 3.2 | Legal service 按 ?lang= 返回不同版本 | legal.service.ts | 3.1 |
| 3.3 | 合同模板创建中英双版本 | RegistrationContractTemplate seed | Phase 2 |
| 3.4 | AI Mock响应增加英文版 | ai.service.ts generateMockResponseEn | Phase 2 |
| 3.5 | TTS音色按语言过滤列表 | volcengine-tts.service.ts | Phase 2 |
| 3.6 | 管理后台也支持语言切换（admin-web） | admin-web (可选) | Phase 2 |

### Phase 4: 扩展语言 (V2)

| 步骤 | 内容 | 备注 |
|------|------|------|
| 4.1 | 萨摩亚语(sm)语言包 | 用DeepSeek翻译初稿 + 人工校对 |
| 4.2 | 日语(ja)语言包 | 同上 |
| 4.3 | 韩语(ko)语言包 | 同上 |
| 4.4 | 繁体中文(zh-TW)语言包 | 可用工具批量转换简→繁 |
| 4.5 | AI prompt 增加所有V2语言指令 | LANGUAGE_INSTRUCTIONS 扩展 |

---

## 九、风险和注意事项

### 9.1 必须注意的风险

| 风险 | 影响 | 应对措施 |
|------|------|---------|
| **Prisma migrate 可能影响已有数据** | User表加字段需要migrate | 使用 `@default("zh-CN")` 保证存量数据有值 |
| **25个页面逐个替换工作量大** | 约 500-800 处硬编码中文 | 可先用脚本批量查找辅助，人工逐个确认语义 |
| **AI prompt 注入语言后token消耗增加** | 每次对话多 ~50 tokens | 可忽略不计（DeepSeek价格极低） |
| **SMS双模板需要在阿里云控制台创建两个** | 需要审核两个模板 | 英文模板审核通常更快（无敏感词） |
| **法律文档翻译需要法务审核** | 翻译不准确有法律风险 | 先出初稿，找专业人士审核后再上线 |
| **缓存问题**：切换语言后旧数据可能残留 | 用户看到混合语言 | 切换时清除部分缓存 + API请求强制refresh |

### 9.2 性能考虑

- **语言包懒加载**: vue-i18n 支持动态 import()，初始只加载 zh-CN，切换时才加载 en-US
- **APK体积**: 两个JSON语言包合计约 30-50KB（gzip后 ~10KB），可接受
- **API性能**: Accept-Language 解析是 O(1) 操作，几乎零开销
- **DB查询**: User.language 字段已在内存（JWT解码），无需额外查库

---

## 十、验收标准

### Phase 1 完成标准

- [ ] H5 APP首次打开显示语言引导页（非中文环境也显示）
- [ ] 选择English后，所有UI文案切换为英文
- [ ] 切换语言后刷新页面，语言偏好保持
- [ ] 顶栏地球图标可以随时切换语言
- [ ] 25个页面零硬编码中文（可通过 grep `"[\u4e00-\u9fa5]"` 验证）

### Phase 2 完成标准

- [ ] API请求自动携带 Accept-Language 头
- [ ] 登录接口返回 user.language 字段
- [ ] 错误消息（验证码/手机号/权限等）跟随语言切换
- [ ] AI对话在选择英文界面时以英文回复
- [ ] 短信验证码根据语言发不同模板
- [ ] PUT /api/users/language 接口可用

### 全量完成标准

- [ ] 法律文档有中英双语版本
- [ ] 合同生成支持中英双语
- [ ] TTS音色按语言过滤
- [ ] 管理后台也能看到用户的语言偏好
- [ ] APK打包后真机验证多语言切换流畅

---

## 附录 A: 快速排查命令

```bash
# 查找H5前端还有哪些硬编码中文（排除语言包文件）
cd apps/h5-app/src
grep -r "[\u4e00-\u9fa5]" --include="*.tsx" --include="*.ts" \
  | grep -v "locales/" \
  | grep -v "node_modules/"

# 查找后端还有哪些硬编码中文错误消息
cd apps/api/src
grep -rn "throw new.*Exception('" --include="*.ts" \
  | grep -v "node_modules/" \
  | grep "[\u4e00-\u9fa5]"
```
