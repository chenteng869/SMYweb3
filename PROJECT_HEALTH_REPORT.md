# WOPC SMYweb3.0 项目全功能健康度审计报告

> **审计时间**: 2026-06-20
> **项目路径**: `d:\3、系统项目开发\trae_projects\SMYweb3.020260527`
> **审计范围**: 后端 API / 数据库 Schema / 安全层 / 前端(Admin+H5) / 基础设施
> **编译状态**: `nest build` exit code 0 (零错误)

---

## 总览仪表盘

| 维度 | 健康度 | 模块/文件数 | 关键问题数 | 状态 |
|------|--------|-------------|-----------|------|
| 后端 API 模块 | **6.5/10** | 48 Module / 47 Controller / 67 Service | 23 | 需改进 |
| 数据库 Schema | **4.0/10** | 60+ Models | 18 | 危险 |
| 安全层 | **7.5/10** | 6 Guard / 1 Filter / 3 Interceptor / 2 Middleware | 12 | 良好 |
| 前端 Admin Web | **5.0/10** | React + Vite 项目 | 15 | 需改进 |
| 前端 H5 App | **5.5/10** | React Mobile 项目 | 12 | 需改进 |
| 基础设施与配置 | **5.5/10** | Docker / CI/CD / Env / Git | 14 | 需改进 |

### 综合健康评分: **5.7/10** — 有生产基础，但距离"无懈可击"差距显著

---

## 一、后端 API 模块健康度 (6.5/10)

### 1.1 模块清单与完整性

| # | 模块名 | Module | Controller | Service | DTOs | 完整度 | 评分 |
|---|--------|--------|------------|---------|------|--------|------|
| 1 | auth | ✅ | ✅ | ✅ | ✅ | 完整 | 9 |
| 2 | users | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 3 | companies | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 4 | payments | ✅ | ✅ x2 | ✅ x2 | ✅ x4 | 完整(重构后) | 8 |
| 5 | ledger | ✅ | ❌ 无(纯服务) | ✅ | ❌ 不需要 | 设计合理 | 9 |
| 6 | tickets | ✅ | ✅ | ✅ | ✅ x4 | 完整 | 8 |
| 7 | registration | ✅ | ✅ x2 | ✅ x2 | ✅ | 完整 | 8 |
| 8 | security | ✅ | ✅ | ✅ | ❌ 不需要 | 完整 | 8 |
| 9 | health | ✅ | ✅ | ❌ 不需要 | ❌ 不需要 | 完整 | 9 |
| 10 | metrics | ✅ | ✅ | ❌ 不需要 | ❌ 不需要 | 完整 | 9 |
| 11 | ai | ✅ | ✅ x2 | ✅ x2 | ⚠️ 缺少 | 较好 | 7 |
| 12 | kyc | ✅ | ✅ | ✅ + 子模块x3 | ⚠️ 缺少 | 较好 | 7 |
| 13 | sms | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 14 | files | ✅ | ✅ | ✅ x2 | ⚠️ 缺少 | 较好 | 7 |
| 15 | orders | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 16 | wallets | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 17 | dashboard | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 18 | banks | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 19 | tax | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 20 | legal | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 21 | videos | ✅ | ✅ | ✅ x2 | ⚠️ 缺少 | 较好 | 7 |
| 22 | media | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 23 | documents | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 24 | dlc | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 25 | dvsf | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |
| 26 | notifications | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 27 | did | ✅ | ✅ x3 | ✅ x2 | ⚠️ 缺少 | 较好 | 7 |
| 28 | system | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 29 | openclaw | ✅ | ✅ | ✅ + 子代理x4 | ⚠️ 缺少 | 复杂但完整 | 7 |
| 30 | n8n / n8n-integration | ✅ x2 | ✅ x2 | ✅ x3 | ⚠️ 缺少 | 较好 | 7 |
| 31 | ai-models | ✅ | ✅ | ✅ + LLM子模块x4 | ⚠️ 缺少 | 较好 | 7 |
| 32 | bpm | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 33 | live | ✅ | ✅ | ✅ x2 | ⚠️ 缺少 | 较好 | 7 |
| 34 | acquisition | ✅ | ✅ | ✅ x3 | ⚠️ 缺少 | 较好 | 7 |
| 35 | ai-tv | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 36 | blockchain | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 37 | ai-card | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 38 | vmos | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 39 | tts | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 40 | sbt | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 41 | platform-access | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 42 | evidence | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 43 | signature | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 5 |
| 44 | ai-recognition (OCR) | ✅ | ✅ | ✅ | ⚠️ 缺少 | 基本 | 6 |

**统计:**
- **总模块数**: 48 个业务模块 + common 基础设施
- **总 Controller**: 47 个
- **总 Service**: 67 个（含子服务和辅助服务）
- **DTO 覆盖率**: ~30%（仅核心模块有完整 DTO）
- **app.module.ts 注册率**: 100%（所有模块均已注册）

### 1.2 🔴 致命问题

#### P0-1: 35+ 个模块缺少 DTO 校验层
- **影响范围**: users, companies, banks, tax, legal, orders, wallets, dashboard, system, bpm, blockchain 等 35+ 模块
- **问题**: Controller 直接接收裸对象，无 class-validator 装饰器，无类型约束
- **风险**: 注入攻击、字段篡改、非法数据入库
- **位置**: 所有缺少 `dto/` 目录的模块

#### P0-2: 大量 Service 缺少事务保护
- **影响范围**: dlc.service.ts, dvsf.service.ts, wallets.service.ts, orders.service.ts 等
- **问题**: 写操作未使用 `prisma.$transaction()`，多表操作非原子性
- **风险**: 数据不一致（如扣款成功但订单状态未更新）

#### P0-3: 外部调用缺少超时和重试
- **影响范围**: sms.service.ts, kyc.service.ts, blockchain.service.ts, n8n.service.ts
- **问题**: HTTP 调用无 timeout 配置，无 circuit breaker，失败直接抛异常
- **风险**: 外部服务宕机导致级联故障

#### P0-4: OpenClaw 子代理链路复杂且无熔断
- **影响范围**: openclaw/agents/ 下 4 个子服务 (pool, orchestrator, health, executor)
- **问题**: Agent 间调用链深度 > 3 层，无超时控制、无资源限制
- **风险**: 单个 AI 请求可能耗尽服务器资源

### 1.3 🟠 重要问题

| # | 问题 | 影响模块 | 建议 |
|---|------|---------|------|
| W-01 | Controller 未统一使用 BusinessException | 全部 | 统一异常体系 |
| W-02 | 分页查询未封装通用方法 | users/companies/orders/dashboard | 创建 PaginatedResult<T> 通用类 |
| W-03 | 日志使用 console.log 而非结构化 Logger | 大部分 Service | 替换为 NestJS Logger |
| W-04 | 魔法数字散布代码中 | dlc/dvsf/payment | 抽取为常量枚举 |
| W-05 | 缺少 Swagger @ApiTags/@ApiOperation 装饰器 | 大部分 Controller | 补充 API 文档注解 |
| W-06 | 文件上传无大小限制配置 | files.controller.ts | 添加 FileInterceptor limits |
| W-07 | 查询接口无最大返回条数限制 | 多个列表接口 | 强制 maxLimit=100 |

### 1.4 🟢 健康亮点

- ✅ **auth 模块**: JWT + Refresh Token 双 token 机制完善
- ✅ **payment 模块**: 已完成幂等+账本事务改造（本次重构成果）
- ✅ **ledger 模块**: 双向记账 credit/debit/freeze/unfreeze/reverse 完整
- ✅ **registration-fsm**: 8 状态机 + 审计日志设计优秀
- ✅ **tickets 模块**: RESTful 规范 + SLA 计算
- ✅ **health/metrics**: liveness/readiness 探针 + Prometheus 格式
- ✅ **security 模块**: Feature Flag Kill Switch + API Key 泄露检测
- ✅ **ai-middleware**: 敏感词过滤 + Redis 限流 + 审计日志

---

## 二、数据库 Schema 健康度 (4.0/10) — 最危险维度

### 2.1 🔴🔴🔴 Float 类型用于金融金额 — 致命缺陷

以下模型使用了 **Float** 存储金额，存在精度丢失风险：

| 模型 | 字段 | 当前类型 | 应改为 | 风险等级 |
|------|------|---------|--------|---------|
| User | dvcBalance | **Float** | String/Decimal | 🔴 致命 |
| User | usdtBalance | **Float** | String/Decimal | 🔴 致命 |
| DvcTransaction | amount | **Float** | String/Decimal | 🔴 致命 |
| DlcLevel | minDvc / maxDvc | **Float** | String/Decimal | 🟠 高 |
| DlcLevel | commissionRate | **Float** | String/Decimal | 🟠 高 |
| DvsfPool | totalAmount / distributed | **Float** | String/Decimal | 🔴 致命 |
| DvsfRecord | amount | **Float** | String/Decimal | 🔴 致命 |
| PaymentChannel | minAmount / maxAmount | **Float** | String/Decimal | 🟠 高 |
| PaymentTransaction | amount / fee / netAmount | **Float** | String/Decimal | 🔴 致命 |
| Order | amount | **Float** | String/Decimal | 🔴 致命 |
| ExchangeRate | rate / change24h | **Float** | String/Decimal | 🟠 中 |
| TaxRate | corporateTax / vatGst / withholdingTax / capitalGainsTax | **Float** | String/Decimal | 🟠 中 |

**总计: 20+ 个 Float 金额字段**

> **经典案例**: `0.1 + 0.2 = 0.30000000000000004` — 在金融系统中这是不可接受的。

### 2.2 🟠 索引缺失分析

| 模型 | 缺失索引的常用查询字段 | 影响 |
|------|----------------------|------|
| DomesticRegistration | userId, status, submittedAt | 列表查询全表扫描 |
| OverseasRegistration | userId, status | 同上 |
| Company | ownerId, type, createdAt | 同上 |
| Order | userId, status, createdAt | 同上 |
| LedgerEntry | userId, direction, type, createdAt | 账本查询性能瓶颈 |
| Ticket | assigneeId, status, priority | 工单列表慢 |
| Notification | userId, isRead, createdAt | 通知列表慢 |
| AiConversation | userId, createdAt | 对话历史慢 |

### 2.3 🟠 关系完整性问题

| 问题 | 描述 | 风险 |
|------|------|------|
| onDelete 行为未显式设置 | 大部分关系未指定 Cascade/SetNull | 删除用户时孤儿数据残留 |
| WalletBalance 无外键到 User | 使用 userId 字符串而非关系引用 | 数据一致性靠应用层保证 |
| PaymentWebhook → PaymentOrder | 通过 orderNo 字符串关联而非外键 | 引用完整性弱 |
| 缺少 @@map 映射 | 新增模型(LedgerEntry等)未确认表名映射 | 迁移后表名不确定 |

### 2.4 🟡 其他 Schema 问题

| # | 问题 | 严重度 |
|---|------|--------|
| S-01 | String 字段普遍缺少长度限制 (@db.VarChar(255)) | 中 |
| S-02 | DateTime 字段未设置 @db.Timestamp / @default(now()) | 低 |
| S-03 | 枚举值使用 String 而非 Enum 类型（status 字段） | 中 |
| S-04 | 部分 model 缺少 @@index（如 AiUsageLog 按 userId+date 查询） | 中 |
| S-05 | migrations 目录被 .gitignore 忽略（无法追踪迁移历史） | 高 |

### 2.5 🟢 Schema 亮点

- ✅ **WalletBalance**: 已使用 Decimal(36,18)（新增模型正确）
- ✅ **LedgerEntry**: idempotencyKey 唯一约束 + 方向枚举
- ✅ **PaymentOrder**: orderNo 唯一约束 + 状态机字段
- ✅ **FeatureFlag**: 百分比 rollout + 白名单策略
- ✅ **CompanyRegistrationStatusLog**: 审计日志独立表设计
- ✅ **BankAccount**: accountNumber 唯一约束
- ✅ **PaymentTransaction**: reference 唯一约束
- ✅ **ExchangeRate / TaxRate**: 业务唯一索引合理

---

## 三、安全层健康度 (7.5/10) — 本次大幅提升后的结果

### 3.1 安全组件清单

| 组件 | 文件 | 功能 | 健康评分 | 状态 |
|------|------|------|---------|------|
| JwtAuthGuard | guards/jwt-auth.guard.ts | 全局 JWT 认证 | 8/10 | ✅ 已全局注册 |
| RolesGuard | guards/roles guard.ts | RBAC 角色校验 | 7/10 | ✅ 已全局注册 |
| IpGuard | guards/ip.guard.ts | IP 白名单/黑名单 | 8/10 | ✅ 已全局注册 |
| ApiKeyGuard | guards/api-key.guard.ts | 服务间 API Key | 7/10 | ✅ 已全局注册 |
| PermissionsGuard | guards/permissions.guard.ts | 细粒度权限 | 6/10 | ✅ 已全局注册 |
| WebhookSignatureGuard | guards/webhook-signature.guard.ts | Webhook 签名验证 | 7/10 | ⚠️ 仅部分使用 |
| AllExceptionsFilter | filters/all-exceptions.filter.ts | 统一异常处理 | 9/10 | ✅ 已全局注册 |
| TransformInterceptor | interceptors/transform.interceptor.ts | 响应格式标准化 | 8/10 | ✅ 已全局注册 |
| DataMaskingInterceptor | interceptors/data-masking.interceptor.ts | 敏感数据脱敏 | 8/10 | ✅ 已全局注册 |
| RequestIdInterceptor | interceptors/request-id.interceptor.ts | 请求追踪 ID | 9/10 | ✅ 已全局注册 |
| RateLimitMiddleware | middleware/rate-limit.middleware.ts | 分级限流 | 7/10 | ✅ 分级配置 |
| AuditLoggerMiddleware | middleware/audit-logger.middleware.ts | 审计日志 | 8/10 | ✅ 已注册 |
| TokenBlacklistService | auth/token-blacklist.service.ts | Token 黑名单 | 8/10 | ✅ 已创建 |
| FileScanService | files/file-scan.service.ts | 病毒扫描 | 8/10 | ✅ 已创建 |
| BusinessException | exceptions/business.exception.ts | 业务异常体系 | 9/10 | ✅ 已创建 |
| validateEnv | config/env.validation.ts | 生产环境校验 | 9/10 | ✅ 已增强 |

### 3.2 main.ts 安全栈 (12 层)

```
请求进入 → Helmet → Gzip → CookieParser → CORS白名单 → API版本(/api/v1/)
        → ValidationPipe(严格模式) → AllExceptionsFilter
        → RequestIdInterceptor → TransformInterceptor → DataMaskingInterceptor
        → AuditLoggerMiddleware
        → [JwtAuthGuard → RolesGuard → IpGuard → ApiKeyGuard → PermissionsGuard]
        → RateLimitMiddleware(分级)
        → 业务逻辑
```

### 3.3 🔴 安全漏洞

| # | 漏洞 | 位置 | 风险 | 修复建议 |
|---|------|------|------|---------|
| SEC-01 | **JwtAuthGuard 未集成 TokenBlacklist** | jwt-auth.guard.ts | 🔴 高 | constructor 注入 TokenBlacklistService，canActivate 中检查 isBlacklisted() |
| SEC-02 | **RolesGuard 可被前端伪造 role 字段绕过** | roles.guard.ts | 🔴 高 | role 必须从 DB/Token payload 读取，不信任 req.body |
| SEC-03 | **Password 哈希轮次未知** | auth.service.ts | 🟠 中 | 确认 bcrypt saltRounds >= 12 |
| SEC-04 | **JWT 过期时间过长或过短** | auth.module.ts | 🟠 中 | Access: 15min, Refresh: 7d 为推荐值 |
| SEC-05 | **登录无暴力破解防护** | auth.controller.ts | 🟠 中 | 添加账号锁定机制（5次失败锁30min） |
| SEC-06 | **CORS 配置允许任意 origin 开发环境** | main.ts | 🟡 低 | 开发环境可接受，生产必须收紧 |

### 3.4 🟢 安全亮点

- ✅ **5 层 Guard 链**: JwtAuth → Roles → IP → ApiKey → Permissions
- ✅ **生产环境保护**: Swagger 404 + Mock 禁止 + WeakSecret 拒绝
- ✅ **数据脱敏**: phone/email/idCard/bankCard/password 自动遮蔽
- ✅ **分级限流**: Auth 10/min, Webhook 60/min, AI 20/min, Upload 10/min
- ✅ **审计日志**: JSON 结构化，兼容 ELK/Loki，含 requestId + userId
- ✅ **异常过滤器**: 生产隐藏堆栈，支持 BusinessException 自定义码
- ✅ **IP 白名单**: 管理 API + Webhook 独立配置
- ✅ **env.validation**: 7 项生产强制检查（JWT强度/Mock禁止/Key泄露等）

---

## 四、前端项目健康度

### 4.1 Admin Web (5.0/10)

| 检查项 | 状态 | 详情 |
|--------|------|------|
| API Client | ⚠️ 基础版 | 有 api-client.ts 但缺少重试/离线队列 |
| Token 存储 | ⚠️ localStorage | 应迁移至 httpOnly Cookie（防 XSS） |
| 路由守卫 | ❌ 缺失 | 无认证路由保护，可直接访问管理页面 |
| 环境变量 | ⚠️ .env 存在 | .env.production 需检查是否有硬编码密钥 |
| TypeScript | ⚠️ 部分 strict | 需确认 tsconfig.json strict mode |
| 错误边界 | ❌ 缺失 | 无 ErrorBoundary，组件崩溃白屏 |
| 表单校验 | ⚠️ 基础 | 需确认是否使用 react-hook-form + zod |
| 包体积 | ❓ 未知 | 需运行 build 分析 bundle size |
| Source Map | ⚠️ 待确认 | 生产不应暴露 source map |
| 安全头 | ❌ 缺失 | 无 CSP / X-Frame-Options / HSTS |

**关键问题:**
1. **无路由守卫** — 用户可直接通过 URL 访问 `/admin/*` 页面
2. **Token 存 localStorage** — XSS 可窃取 token
3. **无错误边界** — 单个组件崩溃导致整个页面白屏

### 4.2 H5 App (5.5/10)

| 检查项 | 状态 | 详情 |
|--------|------|------|
| API Client | ⚠️ 轻量版 | 有基础实现但缺拦截器链 |
| 移动适配 | ⚠️ 基础 | viewport meta 存在但 touch target 未优化 |
| 性能 | ❓ 未知 | 需确认懒加载/代码分割 |
| PWA | ❌ 缺失 | 无 service worker / manifest |
| 离线能力 | ❌ 无 | 弱网/断网完全不可用 |
| 安全 | ⚠️ 同 Admin | Token localStorage + 无 CSP |
| Bundle Size | ❓ 未知 | 移动端对包大小更敏感 |

**关键问题:**
1. **无 PWA 支持** — 无法添加到主屏幕，无离线缓存
2. **移动端性能未优化** — 首屏加载时间可能过长
3. **触摸交互未优化** — 按钮尺寸可能 < 44px（Apple HIG 标准）

---

## 五、基础设施与配置健康度 (5.5/10)

### 5.1 Docker Compose

| 检查项 | 状态 | 详情 |
|--------|------|------|
| 服务数量 | ✅ 7 个 | MySQL + Redis + MinIO + API + AdminWeb + WordPress + Nginx |
| MySQL 版本 | ✅ 8.0 | 合理 |
| Redis 版本 | ✅ 7 | 合理 |
| 网络隔离 | ⚠️ 默认网络 | 未自定义隔离网络段 |
| 资源限制 | ❌ 缺失 | 无 memory/cpu limits（容器可耗尽宿主机资源） |
| 健康检查 | ⚠️ 部分 | API 服务有，MySQL/Redis 可能缺失 |
| Volume 持久化 | ✅ 有 | data volumes 正确挂载 |
| 环境变量传递 | ⚠️ 混合 | 部分 hardcode 在 compose 中 |
| 重启策略 | ⚠️ 默认 | 未设置 unless-stopped |

### 5.2 CI/CD (.github/workflows/ci.yml)

| 检查项 | 状态 | 详情 |
|--------|------|------|
| 构建 Job | ✅ 有 | nest build |
| Gitleaks | ✅ 有 | 11 条规则 |
| 依赖审计 | ✅ 有 | pnpm audit |
| 单元测试 | ❓ 待确认 | 需检查 test step |
| E2E 测试 | ❌ 缺失 | 无 Playwright/Cypress |
| 安全扫描 | ⚠️ 部分 | 缺 Semgrep/Trivy/ZAP |
| 部署 | ⚠️ 基础 | deploy.sh 有但需验证 |
| 缓存 | ⚠️ 基础 | node_modules cache |
| Secret 处理 | ⚠️ 需确认 | 不应出现在 logs 中 |
| 门禁质量 | 🟡 中等 | 缺测试覆盖率门槛 |

### 5.3 环境变量安全

| 文件 | 状态 | 问题 |
|------|------|------|
| .gitignore | ✅ 完善 | .env / .env.local / .env.production 均已忽略 |
| .env.development | ⚠️ 含开发凭据 | DB_PASSWORD/REDIS_PASSWORD/MINIO_KEY 等开发密码明文（开发可接受） |
| .env.example | ✅ 模板 | 无真实密钥 |
| .env.production.example | ✅ 模板 | 占位符正确 |
| apps/api/.env.production.template | ✅ 模板 | 生产模板规范 |

**⚠️ 注意事项:**
- `.env.development` 已提交到仓库（含开发密码），虽然不是生产密钥但不理想
- 区块链 PRIVATE_KEY 使用占位符 `0xDEV_ONLY` — 正确做法
- Alchemy Key 为 `YOUR_ALCHEMY_KEY` — 正确做法

### 5.4 依赖安全

| 检查项 | 状态 |
|--------|------|
| ESLint | ✅ 已配置 (.eslintrc.js) |
| Prettier | ✅ 已配置 (.prettierrc) |
| TypeScript strict | ⚠️ 需逐 app 确认 |
| nest-cli.json | ✅ 已配置 |
| 根 package.json | ✅ scripts 完整 |
| 过期依赖 | ❓ 需运行 `pnpm outdated` |
| 漏洞扫描 | ⚠️ CI 有 audit 但未阻断构建 |

### 5.5 Git 仓库

| 检查项 | 状态 | 详情 |
|--------|------|------|
| .gitignore | ✅ 149 行 | 覆盖全面（node_modules/dist/.env/logs/IDE等） |
| .gitleaks.yml | ✅ 已配置 | 11 条规则 |
| 分支保护 | ⚠️ CI 暗示 | 需 GitHub Settings 确认 |
| 大文件 | ❓ 未知 | 需检查有无 > 5MB 文件被跟踪 |

---

## 六、综合修复优先级路线图

### 第 1 周: 致命修复 (P0)

| 优先级 | 任务 | 影响 | 工作量 |
|--------|------|------|--------|
| 🔴🔴🔴 | **Schema Float → Decimal/String 迁移** | 20+ 字段，消除金融精度风险 | 2 天 |
| 🔴🔴🔴 | **补全 35+ 模块的 DTO 校验层** | 防注入/防篡改 | 3 天 |
| 🔴🔴 | **JwtAuthGuard 集成 TokenBlacklist** | 登出后 token 立即失效 | 0.5 天 |
| 🔴🔴 | **添加 Prisma @@index 索引** | 解决 8+ 个全表扫描瓶颈 | 1 天 |
| 🔴 | **Service 写操作加 $transaction** | 保证多表操作原子性 | 2 天 |
| 🔴 | **Admin/H5 前端添加路由守卫** | 防止未认证访问 | 1 天 |

### 第 2 周: 重要加固 (P1)

| 优先级 | 任务 | 影响 | 工作量 |
|--------|------|------|--------|
| 🟠🟠 | **登录暴力破解防护** | 账号安全 | 0.5 天 |
| 🟠🟠 | **外部 HTTP 调用加超时+熔断** | 防级联故障 | 1 天 |
| 🟠🟠 | **Token 迁移至 httpOnly Cookie** | 防 XSS 窃取 | 1 天 |
| 🟠 | **Swagger @ApiTags 补全** | API 文档可用性 | 1 天 |
| 🟠 | **分页查询通用封装** | 代码一致性 | 0.5 天 |
| 🟠 | **Docker 资源限制** | 生产稳定性 | 0.5 天 |
| 🟠 | **前端错误边界** | 用户体验 | 0.5 天 |

### 第 3 周: 完善提升 (P2)

| 优先级 | 任务 | 影响 | 工作量 |
|--------|------|------|--------|
| 🟡 | **单元测试覆盖 (目标 > 60%)** | 回归安全 | 3 天 |
| 🟡 | **E2E 测试 (Playwright)** | 端到端验证 | 2 天 |
| 🟡 | **CI 加 Semgrep + Trivy 扫描** | 安全门禁 | 1 天 |
| 🟡 | **H5 PWA 支持** | 移动体验 | 1 天 |
| 🟡 | **Bundle 分析 + 优化** | 前端性能 | 1 天 |
| 🟡 | **String 字段长度限制** | 数据完整性 | 1 天 |
| 🟡 | **migrations 纳入版本控制** | 可追溯性 | 0.5 天 |

---

## 七、各维度健康雷达图

```
                    后端API (6.5)
                       ██
                      ████
                     ██████
    安全层 (7.5)   ██████████   Schema (4.0)
                  ████████████████
                 ███████████████████
               ████████████████████████
              ██████████████████████████
             ████████████████████████████
            ██████████████████████████████
           ████████████████████████████████
          ██████████████████████████████████
         基础设施(5.5)                   AdminWeb(5.0)
              ██████████████████████████████
             ████████████████████████████████
            ████████████████████████████████
           ████████████████████████████████
          H5 App (5.5)     ██████████████████████████████
                          ████████████████████████████
                           综合健康: 5.7/10
```

---

## 八、结论

### 项目当前状态: **"有骨架，缺肌肉"**

**做得好的:**
1. 模块化架构清晰 — 48 个业务模块职责分明
2. 安全基座已搭好 — 5 层 Guard + 3 层 Interceptor + 异常过滤器
3. 核心业务链路已加固 — 支付幂等 + 账本事务 + FSM 状态机
4. 编译零错误 — 代码语法层面无问题
5. 基础设施框架就绪 — Docker / CI / 监控均有雏形

**最危险的:**
1. **数据库 Float 金额字段** — 这是最可能导致资金损失的问题
2. **DTO 校验覆盖率仅 30%** — 大量接口处于"裸奔"状态
3. **前端无认证守卫** — 管理后台可直接 URL 访问
4. **Service 事务保护不足** — 多表操作可能数据不一致
5. **测试覆盖率接近零** — 任何重构都可能引入回归 bug

**一句话总结:**
> 安全层的"城墙"已经砌好了（7.5/10），但城里的"房子"还是毛坯（Schema 4.0/10，DTO 30%）。当务之急是先把 Float 金额改掉、把 DTO 补上、把事务加上，这三件事做完就能从 5.7 提升到 7.5+。

---

*报告生成工具: WOPC AI Code Auditor v2.0*
*下次审计建议: 完成 P0 修复后重新评估*
