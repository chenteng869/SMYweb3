# SMYweb3.0 生产就绪冲刺 — 开发任务清单（Sprint 1）

> **目标**: 把项目从"演示版 100% ✅"推到"生产版可开放注册、收真实资金"
> **方法论**: 5W2H 七维分析 + 验收标准 + 子任务分解
> **时间窗口**: 1 周（46h P0 必做）+ 第 2 周 58h P1 必做
> **总工时**: ~104 人时 + 服务器/服务费
> **版本**: v1.0 | **日期**: 2026-06-24

---

## 📊 任务总览

| # | 任务 | 优先级 | 工时 | 依赖 | 阻塞 | 状态 |
|---|------|--------|------|------|------|------|
| 1 | DeepSeek API Key 轮换 | **P0-最高** | 0.5h | 无 | ❌ 立即 | ⬜ 待启动 |
| 2 | 真实外部服务对接（Stripe/SMS/KYC） | **P0** | 34h | #1 | ❌ 阻塞上线 | ⬜ 待启动 |
| 3 | 内存存储迁移到 MySQL | **P0** | 12h | 无 | ❌ 阻塞上线 | ⬜ 待启动 |
| 4 | 域名 + SSL 证书 + 服务器部署 | **P0** | 2h + 费用 | #1-3 | ❌ 阻塞上线 | ⬜ 待启动 |
| 5 | 单元测试覆盖率提升（→30%） | **P1** | 40h | #2 #3 | ⚠️ 强烈建议 | ⬜ 待启动 |
| 6 | 压力测试 + 性能调优 | **P1** | 16h | #4 | ⚠️ 强烈建议 | ⬜ 待启动 |
| | **合计** | | **~104h** | | | |

---

## 🎯 Sprint 节奏建议

```
第 1 周（46h 必做）:
  Day 1 上午: #1 (0.5h)  ─┐
  Day 1 下午 - Day 2: #3 (12h) ─┤ 并行
  Day 2 - Day 4: #2 (34h)       ─┘
  Day 4 下午: #4 (2h) 部署上线
  ────────────────▶ 周末可演示

第 2 周（58h 推荐）:
  Day 5 - Day 8: #5 测试 (40h)
  Day 9 - Day 10: #6 压测 (16h)
  ────────────────▶ 生产就绪 100%
```

---

# 任务 #1：DeepSeek API Key 轮换

> 🔴 **P0-最高 / 立即执行** — 旧 Key 已在文档泄露，有被盗刷风险

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 在 DeepSeek Console 创建一个新的 API Key，替换 .env 中已泄露的 `sk-fbab...3231`，并删除旧 Key |
| **Why** | 旧 Key `sk-fbab...3231` 已经在 `PRODUCTION_DELIVERY_CHECKLIST.md` 等多处文档中明文出现，任何能访问文档的人都能盗用，按 token 计费可能被刷到破产 |
| **Who** | **执行**: 项目负责人 / Tech Lead；**审批**: CTO |
| **When** | **立即**（今天内）；**工时**: 0.5 小时 |
| **Where** | **生成新 Key**: https://platform.deepseek.com/api_keys；**替换位置**: `apps/api/.env.production`、`apps/api/.env.staging`、CI Secrets |
| **How** | 1) 登录 DeepSeek Console → API Keys → Create new secret key → 命名 `smyweb3-prod-2026-06` → 复制 Key → 立即保存（页面关闭后无法再查看）→ 2) 编辑 `apps/api/.env.production`，替换 `DEEPSEEK_API_KEY=sk-xxx` → 3) 编辑 CI Secrets（GitHub Settings → Secrets → `DEEPSEEK_API_KEY`）→ 4) 部署后验证：`curl -X POST https://api.deepseek.com/chat/completions -H "Authorization: Bearer $NEW_KEY"` 返回 200 → 5) **确认新 Key 生效后**再删除旧 Key |
| **How Much** | **工作量**: 0.5h；**成本**: ¥0（Key 本身免费，按用量计费）；**风险**: 删除旧 Key 前若新 Key 没生效会断 AI 功能 5-10 分钟 |

### 子任务清单

- [ ] **#1.1** 登录 DeepSeek Console 创建新 Key（命名带日期便于管理）
- [ ] **#1.2** 更新 `apps/api/.env.production` 和 `.env.staging` 的 `DEEPSEEK_API_KEY`
- [ ] **#1.3** 更新 GitHub Secrets（如果有 CI 用到）
- [ ] **#1.4** 更新 K8s/Docker 环境变量（如果是容器化部署）
- [ ] **#1.5** 本地启动 API 测试 `POST /api/ai/chat` 是否正常
- [ ] **#1.6** 确认新 Key 全链路生效后，删除旧 Key
- [ ] **#1.7** 在 Gitleaks 规则中加固 DeepSeek Key 匹配模式
- [ ] **#1.8** 提交 PR（标题: `chore(security): rotate DeepSeek API key`）

### 验收标准

- [ ] 旧 Key `sk-fbab...3231` 已被吊销（删除后调用返回 401）
- [ ] 新 Key 已写入所有环境配置文件
- [ ] `POST /api/ai/chat` 测试 3 次全部 200 OK
- [ ] `.gitleaks.yml` 新增 `sk-[a-f0-9]{32,}` 模式防止再泄露
- [ ] PR 已合并到 main 并部署到生产

### 风险

| 风险 | 等级 | 缓解措施 |
|------|------|---------|
| 删除旧 Key 后发现新 Key 配错 | 🟡 中 | 先在 staging 环境验证 30 分钟再上 prod |
| CI 用到旧 Key 但忘了更新 | 🟡 中 | 触发一次 PR build 验证 |

---

# 任务 #2：真实外部服务对接（Stripe / SMS / KYC）

> 🔴 **P0 / 阻塞上线** — 三大服务全是 Mock 模式，用户收不到真短信、付不了款、KYC 走不通

## 子任务拆分

| 子任务 | 服务 | 工时 | 成本 |
|--------|------|------|------|
| #2.1 | 阿里云 SMS 真实对接 | 6h | ¥0.045/条 |
| #2.2 | Stripe 支付真实对接 | 16h | 2.9% + $0.30/笔 |
| #2.3 | Sumsub KYC 真实对接 | 12h | $1-3/次 |
| | **合计** | **34h** | |

---

## #2.1 阿里云 SMS 真实对接

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 替换 `SMS_PROVIDER=mock` 为 `aliyun`，集成 `@alicloud/dysmsapi20170525` SDK，实现真实短信下发 |
| **Why** | Mock 模式验证码只在控制台打印，用户收不到。萨摩亚/中国大陆用户无法完成注册/登录 |
| **Who** | 后端开发者（熟悉阿里云 SDK） |
| **When** | 第 1 周 Day 1 下午 - Day 2 上午 |
| **Where** | **代码**: `apps/api/src/modules/sms/sms.service.ts`；**配置**: `SMS_PROVIDER=aliyun` + 阿里云 AccessKey；**依赖**: `@alicloud/dysmsapi20170525` |
| **How** | 1) 申请阿里云账号 → 开通 SMS 服务 → 申请签名"萨摩亚创业家"（需营业执照 1-3 天审核）→ 创建模板 SMS_123456（"您的验证码：${code}，5分钟内有效"）→ 2) 创建 RAM 子账号 AccessKey（不要用主账号）→ 3) `npm install @alicloud/dysmsapi20170525 @alicloud/openapi-client` → 4) 改造 `SmsService.send()`：根据 `SMS_PROVIDER` 环境变量路由到 mock 或 aliyun provider → 5) aliyun provider 调 `client.sendSms({ PhoneNumbers, SignName, TemplateCode, TemplateParam: { code } })` → 6) 错误处理：捕获 `isv.BUSINESS_LIMIT_CONTROL`（发送频率限制）返回 429 |
| **How Much** | **工作量**: 6h；**成本**: 国内短信 ¥0.045/条、国际短信 ¥0.5-1/条；**配置项**: `ALIYUN_ACCESS_KEY_ID` / `ALIYUN_ACCESS_KEY_SECRET` / `ALIYUN_SMS_SIGN_NAME` / `ALIYUN_SMS_TEMPLATE_CODE` |

### 子任务清单

- [ ] **#2.1.1** 申请阿里云账号 + 开通 SMS 服务（需营业执照，1-3 天）
- [ ] **#2.1.2** 申请短信签名 + 模板（审核 1-3 天）
- [ ] **#2.1.3** 创建 RAM 子账号 AccessKey
- [ ] **#2.1.4** `npm install @alicloud/dysmsapi20170525`
- [ ] **#2.1.5** 在 `SmsProviderFactory` 中注册 `AliyunSmsProvider`
- [ ] **#2.1.6** 改造 `SmsService.send()` 路由逻辑
- [ ] **#2.1.7** 在 `env.validation.ts` 中加入新环境变量
- [ ] **#2.1.8** 本地测试：发一条短信到自己的手机
- [ ] **#2.1.9** 错误处理：`isv.BUSINESS_LIMIT_CONTROL` → 429
- [ ] **#2.1.10** 编写 `sms.service.spec.ts` 单元测试

### 验收标准

- [ ] `POST /sms/send { phone: "13800138000" }` 真实收到 6 位验证码短信
- [ ] 60 秒内重复发送返回 429
- [ ] 错误验证码返回 400
- [ ] 阿里云控制台"发送记录"能看到调用日志

---

## #2.2 Stripe 支付真实对接

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 集成 Stripe SDK，实现信用卡/借记卡支付 + Webhook 回调（支付成功/退款/争议）|
| **Why** | 国际用户（萨摩亚创业者、海外华人）无法使用支付宝/微信支付。Stripe 支持 135+ 货币，是全球最受欢迎的支付网关 |
| **Who** | 后端支付模块开发者 |
| **When** | 第 1 周 Day 2 - Day 3 |
| **Where** | **代码**: `apps/api/src/modules/payments/providers/stripe.provider.ts`；**依赖**: `stripe` (Node SDK)；**控制台**: https://dashboard.stripe.com |
| **How** | 1) 申请 Stripe 账号（需企业主体，海外公司或个人均可）→ 获取 `STRIPE_SECRET_KEY`（live mode `sk_live_xxx`）和 `STRIPE_WEBHOOK_SECRET` → 2) `npm install stripe` → 3) 完善 `StripeProvider`：已存在 null-safety 框架，需补充 `createPaymentIntent()` / `confirmPayment()` / `handleWebhook()` → 4) 注册 Webhook 端点 `POST /api/payments/webhook/stripe`（必须在 raw body 解析，不走 JSON parser）→ 5) Webhook 签名验证：`stripe.webhooks.constructEvent(rawBody, signature, webhookSecret)` → 6) 处理 `payment_intent.succeeded` / `charge.refunded` / `charge.dispute.created` 三种事件 → 7) 退款 API：`stripe.refunds.create({ payment_intent, amount })` |
| **How Much** | **工作量**: 16h；**成本**: 2.9% + $0.30/笔（Visa/Mastercard 费率）；**配置项**: `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PUBLISHABLE_KEY`（前端用） |

### 子任务清单

- [ ] **#2.2.1** 注册 Stripe 账号 + 激活 live mode（KYC 审核 1-7 天）
- [ ] **#2.2.2** 获取 `STRIPE_SECRET_KEY` 和 `STRIPE_WEBHOOK_SECRET`
- [ ] **#2.2.3** `npm install stripe`
- [ ] **#2.2.4** 实现 `StripeProvider.createPaymentIntent({ amount, currency, metadata })`
- [ ] **#2.2.5** 实现 `StripeProvider.refund({ paymentIntentId, amount })`
- [ ] **#2.2.6** 在 main.ts 中配置 `/payments/webhook/stripe` 走 raw body
- [ ] **#2.2.7** 实现 `handleWebhook()` 验证签名 + 路由事件
- [ ] **#2.2.8** 在 `Payment` Service 中处理 webhook 事件（更新订单状态、记录流水）
- [ ] **#2.2.9** 前端集成 Stripe.js + Elements（`apps/h5-app/src/pages/PaymentConsole.tsx`）
- [ ] **#2.2.10** 用 Stripe 测试卡 `4242 4242 4242 4242` 跑通完整支付流程
- [ ] **#2.2.11** 切换到 live mode 测试 1 笔真实交易（$0.50 自测）
- [ ] **#2.2.12** 编写 `stripe.provider.spec.ts` 单测（mock stripe 客户端）

### 验收标准

- [ ] `POST /api/payments/create-intent` 返回 Stripe `client_secret`
- [ ] 前端用 Stripe.js 完成 1 笔真实支付（$0.50 自测）
- [ ] Webhook 收到 `payment_intent.succeeded` 并更新订单状态为 `paid`
- [ ] 退款 API 调通：`POST /api/payments/:id/refund` 返回 refund 对象
- [ ] Stripe Dashboard 看到对应交易记录
- [ ] 错误卡号（如 `4000 0000 0000 0002` 被拒）正确返回错误码

---

## #2.3 Sumsub KYC 真实对接

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 集成 Sumsub KYC 平台，实现身份证/护照 OCR 识别 + 活体检测 + AML 制裁名单筛查 |
| **Why** | 萨摩亚公司注册需符合 AML/FATF 国际合规要求，Sumsub 覆盖 220+ 国家身份证件 |
| **Who** | 后端 KYC 模块开发者 |
| **When** | 第 1 周 Day 3 - Day 4 |
| **Where** | **代码**: `apps/api/src/modules/kyc/providers/sumsub-kyc.provider.ts`；**依赖**: Sumsub REST API（已有 `sumsub.client.ts` 框架）；**控制台**: https://cockpit.sumsub.com |
| **How** | 1) 申请 Sumsub 商业账号（需签 NDA，3-7 天）→ Dashboard → Developer space → 创建 App → 获取 `SUMSUB_APP_TOKEN` / `SUMSUB_SECRET_KEY` → 2) 后端：调用 `POST /resources/applicants` 创建申请人 → 返回 `accessToken`（用于前端 SDK）→ 3) 前端：嵌入 Sumsub Web SDK（`@sumsub/websdk`）→ 用户上传证件 + 活体视频 → 4) Sumsub 审核 → Webhook 回调 `POST /api/kyc/webhook/sumsub` → 5) 后端验证 HMAC-SHA256 签名 → 更新 `kyc.status` → 6) 人工兜底：Webhook 失败时轮询 `GET /resources/applicants/:id/status` |
| **How Much** | **工作量**: 12h；**成本**: $1-3/次 KYC（按级别）；**配置项**: `SUMSUB_APP_TOKEN` / `SUMSUB_SECRET_KEY` / `SUMSUB_WEBHOOK_SECRET` |

### 子任务清单

- [ ] **#2.3.1** 注册 Sumsub 商业账号（商业审核 3-7 天）
- [ ] **#2.3.2** 创建 App + 获取 `APP_TOKEN` / `SECRET_KEY`
- [ ] **#2.3.3** 配置 Webhook 回调 URL（含 HMAC 签名密钥）
- [ ] **#2.3.4** 实现 `SumsubProvider.createApplicant({ userId, levelName })`
- [ ] **#2.3.5** 实现 `SumsubProvider.getAccessToken(applicantId)` 返回给前端
- [ ] **#2.3.6** 实现 `SumsubProvider.handleWebhook()` 验证 HMAC + 路由事件
- [ ] **#2.3.7** 在 `KycService.review()` 中处理 `approved` / `rejected` / `pending` 状态
- [ ] **#2.3.8** 集成到 KYC 提交流程（`POST /api/kyc/submit` → Sumsub）
- [ ] **#2.3.9** 在 `apps/admin-web/src/pages/users/Kyc.tsx` 显示 Sumsub 报告
- [ ] **#2.3.10** 用 Sumsub 测试 applicant ID 跑通完整 KYC 流程
- [ ] **#2.3.11** 编写 `sumsub-kyc.provider.spec.ts` 单测

### 验收标准

- [ ] 真实上传一张测试身份证（Sumsub 提供的测试套件）→ 状态变成 `approved`
- [ ] Webhook 收到 `applicantReviewed` 事件并更新本地 KYC 记录
- [ ] 拒绝场景（模糊照片）→ 状态 `rejected` + 原因 `POOR_QUALITY`
- [ ] HMAC 签名验证失败 → 返回 401 不更新记录
- [ ] 管理员后台能看到 Sumsub 审核报告链接

---

# 任务 #3：内存存储迁移到 MySQL

> 🔴 **P0 / 阻塞上线** — 三个模块用内存数组，重启即丢数据

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 将 3 个模块的内存存储（`InMemoryStore` 模式）迁移到 MySQL：① TaxFiling 报税记录 ② LegalAlert 法律预警 ③ NotificationTemplates 通知模板 |
| **Why** | 内存存储在 `process.exit()` / 容器重启 / OOM 时全部丢失。生产环境不可能接受"重启后用户报税记录消失" |
| **Who** | 后端开发者 × 1（熟悉 Prisma） |
| **When** | 第 1 周 Day 1 下午 - Day 2 |
| **Where** | **Schema**: `apps/api/prisma/schema.prisma`（新增 3 个 Model）；**Service**: `tax.service.ts` / `legal.service.ts` / `notifications.service.ts`；**迁移**: `prisma migrate dev --name add_persistence_models` |
| **How** | 1) 在 `schema.prisma` 中定义 3 个 Model（字段对齐当前内存数组结构）→ 2) `prisma migrate dev` 生成 SQL → 3) `prisma migrate deploy` 在 staging/prod 执行 → 4) 改造 3 个 Service：所有 `this.store.xxx` 改为 `this.prisma.xxx.create/findMany/update/delete` → 5) 删除旧的 `InMemoryStore` 类 → 6) 数据回填脚本：从内存中导出 → CSV → 用 `prisma.xxx.createMany` 导入 |
| **How Much** | **工作量**: 12h（每模块 ~4h）；**风险**: 字段定义错位会导致历史数据丢失；**回滚**: 保留 InMemoryStore 1 周（双写模式） |

### 子任务清单

#### #3.1 TaxFiling 报税记录

- [ ] **#3.1.1** 在 `schema.prisma` 中定义 `TaxFiling` Model（字段：userId, companyId, period, taxType, amount, status, filedAt）
- [ ] **#3.1.2** `prisma migrate dev --name add_tax_filing`
- [ ] **#3.1.3** 改造 `TaxService` 所有 CRUD 方法用 Prisma
- [ ] **#3.1.4** 删除 `InMemoryStore<TaxFiling>` 类
- [ ] **#3.1.5** 数据回填脚本（如有历史数据）
- [ ] **#3.1.6** 编写 `tax.service.spec.ts`

#### #3.2 LegalAlert 法律预警

- [ ] **#3.2.1** 在 `schema.prisma` 中定义 `LegalAlert` Model（字段：type, severity, title, description, deadline, status）
- [ ] **#3.2.2** `prisma migrate dev --name add_legal_alert`
- [ ] **#3.2.3** 改造 `LegalService.getAlerts()` / `markRead()` / `create()` 用 Prisma
- [ ] **#3.2.4** 删除内存数组
- [ ] **#3.2.5** 编写 `legal.service.spec.ts`

#### #3.3 NotificationTemplates 通知模板

- [ ] **#3.3.1** 在 `schema.prisma` 中定义 `NotificationTemplate` Model（字段：code, category, language, subject, body, variables）
- [ ] **#3.3.2** `prisma migrate dev --name add_notification_template`
- [ ] **#3.3.3** 改造 `NotificationTemplatesService` 用 Prisma
- [ ] **#3.3.4** 导入 6 大分类 × 3 模板的默认数据（`prisma/seed-templates.ts`）
- [ ] **#3.3.5** 编写 `notification-templates.service.spec.ts`

### 验收标准

- [ ] `prisma migrate status` 全部 applied，无 drift
- [ ] 3 个模块重启 Docker 容器后数据不丢失
- [ ] 旧的 `InMemoryStore` 类已删除（git grep 确认无引用）
- [ ] 3 个 service 的单测全部通过
- [ ] 手动 CRUD 各 5 次验证数据持久化

---

# 任务 #4：域名 + SSL 证书 + 服务器部署

> 🔴 **P0 / 阻塞上线** — 没有公网入口，其他任务完成也无法验证

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | ① 购买域名（wopc.com 或 smyweb3.com）② 申请 SSL 证书 ③ 购买云服务器 ④ 部署 docker-compose ⑤ 配置 Nginx HTTPS |
| **Why** | 没有生产环境的域名 + 服务器，前面所有开发工作都没法真正"上线"。HTTPS 是 2026 年浏览器强制要求 |
| **Who** | DevOps / 项目负责人 |
| **When** | 第 1 周 Day 4 下午（前面 3 项都完成后）；**前置**: 任务 #1-3 完成 |
| **Where** | **域名商**: 阿里云 / Cloudflare / Namecheap；**云服务器**: 阿里云 ECS / AWS EC2 / 腾讯云 CVM；**SSL**: Let's Encrypt（免费）/ 商业证书 |
| **How** | 1) 购买域名（建议 `.com`，~¥60/年）→ 2) DNS 解析到服务器 IP（A 记录）→ 3) 服务器选型：4 vCPU / 8GB RAM / 100GB SSD / 5M 带宽（~¥300/月）→ 4) 安装 Docker + Docker Compose → 5) `git clone` 仓库 → `cp .env.example .env.production` → 6) 申请 Let's Encrypt：`certbot certonly --nginx -d wopc.com -d api.wopc.com` → 7) `docker compose up -d` → 8) 配置 Nginx HTTPS（参考 `deploy/nginx.conf`）→ 9) 配置自动续期：`certbot renew --cron-job` |
| **How Much** | **工作量**: 2h（不含申请审核等待）；**成本**: 域名 ¥60/年 + 服务器 ¥300/月 + SSL 免费；**风险**: 域名审核 1-3 天 |

### 子任务清单

- [ ] **#4.1** 选定域名（决策：wopc.com / smyweb3.com / 其他）
- [ ] **#4.2** 购买域名（阿里云 / Cloudflare）
- [ ] **#4.3** 选定云服务商（决策：阿里云 / 腾讯云 / AWS / DigitalOcean）
- [ ] **#4.4** 购买 ECS / EC2 服务器（推荐 4C8G 配置）
- [ ] **#4.5** 安装 Docker + Docker Compose + Nginx
- [ ] **#4.6** DNS 解析（api.wopc.com / admin.wopc.com / h5.wopc.com）
- [ ] **#4.7** 申请 Let's Encrypt SSL 证书
- [ ] **#4.8** 配置自动续期 cron：`0 3 * * * certbot renew --quiet`
- [ ] **#4.9** `git clone` + 复制 `.env.production`
- [ ] **#4.10** `docker compose up -d` 一键启动
- [ ] **#4.11** 配置 Nginx HTTPS（`deploy/nginx.conf`）
- [ ] **#4.12** 配置防火墙（开放 80/443，关闭 3000/3306/6379 外网访问）
- [ ] **#4.13** 配置 SSH Key 登录（禁用密码登录）
- [ ] **#4.14** 配置 fail2ban 防止 SSH 爆破
- [ ] **#4.15** 第一次健康检查 + 通知团队

### 验收标准

- [ ] https://wopc.com 可访问管理后台（带绿色锁）
- [ ] https://api.wopc.com/health 返回 200
- [ ] https://h5.wopc.com 可访问 H5 移动端
- [ ] SSL Labs 评分 ≥ A
- [ ] 容器重启后服务自动恢复
- [ ] `mysql/redis/minio` 端口不对外暴露

---

# 任务 #5：单元测试覆盖率提升（→30%）

> 🟡 **P1 / 强烈建议** — 0% 测试覆盖率下改一行代码全靠祈祷

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 为核心 API 编写 Jest + Supertest 单元测试，目标覆盖率 30%（从 0%） |
| **Why** | 当前 0% 覆盖率 = 改一行代码可能破坏 100 个功能但无人知晓。生产环境跑 1 个月后必然爆出 P0 级 Bug |
| **Who** | 后端测试工程师（可外包 1 名中级开发） |
| **When** | 第 2 周 Day 5 - Day 8（40h）；**前置**: 任务 #2 #3 完成（核心 Service 稳定） |
| **Where** | **测试文件**: `apps/api/src/modules/**/*.spec.ts`；**配置**: `apps/api/jest-unit.json`（已有框架）；**覆盖率报告**: `coverage/` |
| **How** | 1) `cd apps/api && npx jest --coverage` 看当前 0% 基线 → 2) 按优先级排序：P0 模块（auth/users/payments/companies）必须 80%+ 覆盖，P1 模块 50%+，P2/P3 模块 30%+ → 3) 用 `@nestjs/testing` 创建 `TestingModule` → 4) Mock Prisma Client（`jest-mock-extended`）→ 5) 用 `supertest` 测 HTTP 端点 → 6) 关键场景：成功路径 + 错误路径 + 鉴权失败 + 参数校验失败 |
| **How Much** | **工作量**: 40h；**目标**: 30% 行覆盖 + 20% 分支覆盖；**关键模块**: auth (90%) / users (80%) / payments (80%) / kyc (70%) / orders (70%) |

### 子任务清单

- [ ] **#5.1** 建立覆盖率基线 `npx jest --coverage` 输出 baseline-report.md
- [ ] **#5.2** 编写 `auth.service.spec.ts`（目标 90%，覆盖 login/register/refresh）
- [ ] **#5.3** 编写 `users.service.spec.ts`（目标 80%）
- [ ] **#5.4** 编写 `payments.service.spec.ts`（目标 80%）
- [ ] **#5.5** 编写 `companies.service.spec.ts`（目标 70%）
- [ ] **#5.6** 编写 `kyc.service.spec.ts`（目标 70%）
- [ ] **#5.7** 编写 `orders.service.spec.ts`（目标 70%）
- [ ] **#5.8** 编写 `notifications.service.spec.ts`（目标 60%）
- [ ] **#5.9** 编写 `did.service.spec.ts`（目标 60%）
- [ ] **#5.10** 编写 `blockchain.service.spec.ts`（目标 50%）
- [ ] **#5.11** 在 CI 中加入 `npm run test:cov` 步骤（覆盖率 < 30% 阻塞合并）
- [ ] **#5.12** 配置 Codecov / Coveralls 上传报告

### 验收标准

- [ ] `npx jest --coverage` 输出 30%+ 行覆盖
- [ ] 关键模块（auth/users/payments）覆盖率 ≥ 80%
- [ ] CI 中覆盖率 < 30% 时 PR 阻塞合并
- [ ] 所有测试在 < 60 秒内完成
- [ ] 0 flaky test（重跑 3 次都通过）

---

# 任务 #6：压力测试 + 性能调优

> 🟡 **P1 / 强烈建议** — 不知道能扛多少并发，营销活动可能让服务挂掉

### 5W2H

| 维度 | 内容 |
|------|------|
| **What** | 用 k6 跑压测脚本，模拟 100 / 500 / 1000 并发用户访问核心 API，定位瓶颈并优化 |
| **Why** | 萨摩亚市场小可能并发不高，但 AI 聊天（DeepSeek 流式）一旦有 KOL 推广可能瞬间 1000+ 并发。生产前必须知道极限 |
| **Who** | 性能工程师（可由后端开发者兼任） |
| **When** | 第 2 周 Day 9 - Day 10（16h）；**前置**: 任务 #4 完成（生产环境就绪） |
| **Where** | **压测工具**: k6（推荐）/ Artillery / JMeter；**脚本**: `tests/load/` 目录；**监控**: Prometheus + Grafana（可选） |
| **How** | 1) 安装 k6 → 2) 编写 `login-flow.js` 压测登录接口（100 并发 5 分钟）→ 3) 编写 `chat-flow.js` 压测 AI 聊天接口（500 并发，验证 DeepSeek 限流）→ 4) 编写 `payment-flow.js` 压测支付创建 → 5) 跑 3 个场景，记录 P50/P95/P99 延迟 → 6) 定位瓶颈（DB / Redis / DeepSeek API）→ 7) 优化（加缓存 / 改连接池 / 加限流）→ 8) 输出压测报告 |
| **How Much** | **工作量**: 16h；**成本**: DeepSeek API 调用费（1000 并发 5 分钟约 ¥10-30）；**目标**: 100 并发 P95 < 500ms / 500 并发 P95 < 2s |

### 子任务清单

- [ ] **#6.1** 安装 k6 + 配置 `tests/load/` 目录
- [ ] **#6.2** 编写 `login-flow.js`（100 并发，验证 /auth/login 性能）
- [ ] **#6.3** 编写 `home-flow.js`（100 并发，验证首页 + 仪表盘加载）
- [ ] **#6.4** 编写 `chat-flow.js`（50 并发 → 200 并发，验证 AI SSE 流）
- [ ] **#6.5** 编写 `payment-flow.js`（100 并发，验证钱包查询）
- [ ] **#6.6** 跑 baseline 压测，记录 P50/P95/P99
- [ ] **#6.7** 定位瓶颈（DB 慢查询 / Redis 连接 / 外部 API）
- [ ] **#6.8** 应用优化：DB 索引 / Redis 缓存 / 限流策略
- [ ] **#6.9** 重新压测，对比优化前后数据
- [ ] **#6.10** 输出 `LOAD_TEST_REPORT.md`
- [ ] **#6.11** （可选）配置 Prometheus + Grafana 监控
- [ ] **#6.12** 设置告警规则（CPU > 80% / 内存 > 90% / P99 > 3s）

### 验收标准

- [ ] 100 并发连续 5 分钟 0 错误
- [ ] 500 并发 P95 延迟 < 2s
- [ ] 1000 并发不出现 5xx 错误（允许降级）
- [ ] DB 慢查询 < 5 个
- [ ] 压测报告 `LOAD_TEST_REPORT.md` 已提交

---

# 📅 总体甘特图

```
         Day1  Day2  Day3  Day4  Day5  Day6  Day7  Day8  Day9  Day10
#1 轮换 [█]
#2 SMS   [████]
#2 Stripe[   ████████]
#2 KYC   [            ██████]
#3 MySQL [████]
#4 部署  [                  ██]
#5 测试  [                        ████████████]
#6 压测  [                                          ████████]
```

# 🛡️ 风险与缓解

| 风险 | 等级 | 缓解措施 |
|------|------|---------|
| 阿里云 SMS 签名审核被拒 | 🟡 中 | 提前 1 周申请；准备护照+企业营业执照 |
| Stripe 商业 KYC 审核被拒 | 🟡 中 | 准备公司注册文件 + 业务说明 |
| 域名 DNS 解析不稳定 | 🟢 低 | 使用 Cloudflare 代理 |
| 服务器被攻击 | 🟡 中 | 提前配置 fail2ban + WAF |
| 压测暴露严重性能问题 | 🟡 中 | 提前 1 周预留 buffer |

# 💰 总成本估算

| 项 | 一次性 | 月度 | 年度 |
|---|--------|------|------|
| 域名 | ¥60 | — | ¥60 |
| 服务器（4C8G） | — | ¥300 | ¥3600 |
| DeepSeek API | — | ¥50-200 | ¥600-2400 |
| 阿里云 SMS（按量） | — | ¥30-100 | ¥360-1200 |
| Stripe 手续费（2.9%+$0.30） | — | 按交易额 | 按交易额 |
| Sumsub KYC（按量） | — | $50-200 | $600-2400 |
| **合计** | **¥60** | **¥400-800 + 按量** | **¥5000-10000 + 交易费** |

# ✅ Sprint 1 完成的定义（Definition of Done）

- [ ] 任务 #1-4 全部完成并部署到生产
- [ ] https://wopc.com 可访问，绿色锁
- [ ] 真实注册 1 个用户：收到 SMS 验证码 → 登录 → 创建公司
- [ ] 真实支付 $0.50 测试：Stripe 收到 → Webhook 回调 → 订单状态更新
- [ ] 任务 #5 完成：单测覆盖率 ≥ 30%
- [ ] 任务 #6 完成：压测报告已 review
- [ ] Gitleaks 扫描 0 风险
- [ ] `git tag v1.0.0-prod` 发布正式版本

# 📞 下一步

1. **评审会议**: 召集 3-5 人评审本文档，确认优先级和工作量
2. **分配任务**: 每项任务明确 owner（建议后端 1-2 人 + DevOps 1 人）
3. **建立看板**: 在 GitHub Projects / Jira / 飞书任务中建立 Sprint 1 看板
4. **启动冲刺**: 从任务 #1（API Key 轮换）开始

---

> **📅 文档版本**: v1.0
> **📅 生成时间**: 2026-06-24
> **🎯 适用场景**: Sprint 1 计划评审、任务分配、进度跟踪
> **📋 关联文档**: [PRODUCTION_DELIVERY_CHECKLIST.md](PRODUCTION_DELIVERY_CHECKLIST.md) / [PROJECT_HEALTH_REPORT.md](PROJECT_HEALTH_REPORT.md)
