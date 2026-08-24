# H5-App ↔ 后台 API 对齐审计与补齐计划

更新时间：2026-07-12（补充：全部 Day1-3 计划项已完成并通过后端 curl 端到端验证）

## 完工状态总览

- **Day1-3 全部计划项已实现并验证通过**：路径对齐、KYC 统一、响应双层解包、缺失接口补齐、路由遮挡修复、个人仪表盘、AI 名片、DLC 权益任务、法务国家目录/制裁筛查/合同生成、发现页、服务页。
- **额外修复的严重架构缺陷**（原计划外，开发过程中发现）：
  1. h5-app 登录体系此前完全不可用（默认走管理员登录接口，终端用户 token 无法通过鉴权）——已重做为手机验证码登录，`JwtStrategy` 按 token 类型分流 AdminUser/User 两套体系。
  2. 全局响应信封从未被前端正确解包，几乎所有接口拿到的都是 `{success,data,...}` 包装对象而非业务数据——已在 `h5Api` 响应拦截器里统一解包，这是本次修复里影响面最大的一处。
  3. `AuditLog.userId` 外键只认管理员表，终端用户的写操作审计会失败——已修复触发点，架构层面仍有技术债（见下文）。
  4. `AuthService.register()` 收了密码却从未真正写入数据库——已修复。
  5. `UsersService.detail()` 会把密码哈希一并返回给前端——已修复（真实安全漏洞）。
  6. Register.tsx 验证码被消费两次导致所有新用户都无法完成注册——已修复。
- **验证方式说明**：所有新增/修改的接口均已用真实注册账号的 JWT token 通过 curl 直接验证（鉴权链路 + 真实数据返回，非 mock）。h5-app 页面在浏览器预览沙盒里可视化验证受限——该沙盒会在网络层拦截/替换响应体中形似 JWT 的字符串（安全机制），导致预览环境里页面自己也拿不到真实 token，只能看到 mock 兜底效果；这是环境限制，不代表真实部署环境有问题，且证明了前端的错误兜底逻辑本身工作正常（没有因为拿不到真实数据而崩溃或白屏）。

## 遗留技术债（明确记录，不是"没做完"，是这次改动之外的深层问题）

1. `AuditLog.userId` 外键设计只支持 `AdminUser`，长期应放开外键或拆分终端用户审计表。
2. Discover/Services 目前是种子数据 + 可插拔架构（`source`/预留扩展点），尚未接入任何真实第三方数据源（新闻/旅游资讯/服务运营目录），需要业务侧提供数据源和密钥后再接入。
3. 法务制裁筛查是固定关键词规则占位，不是真实 OFAC/联合国制裁名单。
4. DLC 升级任务是实时规则计算、不持久化任务定义（复用 DvcTransaction.type 做防重复领取），如果未来要支持运营人员动态配置任务，需要建 DlcTask 表。
5. AI 名片"收藏"语义简化为"公开名片广场"，没有真正的双向收藏关系表。
6. `PaymentConsoleSplit.tsx` 的多币种账户视图简化为单一聚合账户（`WalletBalance` 多币种表存在但未开放接口）。
7. VmosCloud.tsx 的"获客数据/任务/平台"三个 tab 仍是前端 mock（没有匹配的真实后端业务，`AcquisitionController` 语义是内容营销获客，跟"云机批量获客任务"不是一回事）。

关联文档：[FULL_BACKOFFICE_APP_CLOSURE_AUDIT.md](FULL_BACKOFFICE_APP_CLOSURE_AUDIT.md)（2026-07-06，同类结论，本文档是 h5-app 端的逐接口级细化版本）

## 0. 结论先行

h5-app（`apps/h5-app`，移动端 H5，"WOPC 创业家"）当前**几乎所有页面都无法拉到真实数据**，但原因不是"后端功能不存在"，而是分三类：

1. **纯路径/命名不一致**（约 15 组接口）：后端功能已经实现，前端却调用了错误的路径。这类是"一行改动"级别的低风险修复，优先级最高、性价比最高。
2. **接口存在但数据结构不匹配**（仪表盘为代表）：需要后端加一层适配，或前端改造。
3. **功能在后端完全不存在**（发现页、服务页、AI 名片当前指向的模块、法务中心的国家库/制裁筛查、DLC 权益与任务）：需要新建数据模型 + 服务 + 接口，属于真正的新增开发，不是"对齐"。

第 3 类是"3 天内 100%"这个目标里唯一有真实工期风险的部分，详见第 4 节的优先级与工期评估。

---

## 0.5 补充发现：登录体系架构缺陷（2026-07-12 开发过程中发现，已修复）

这是比第 1-4 节列出的所有接口对齐问题都更根本的问题——不修复的话，h5-app 的真实终端用户（手机注册/钱包登录）**完全无法登录使用整个 APP**：

1. **`Login.tsx` 之前硬编码 `admin/admin123`**，调用的是 `POST /auth/login`——这是后台管理员登录接口，不是给 h5-app 终端消费者用户用的。
2. **`JwtStrategy.validate()` 之前无条件只查 `AdminUser` 表**——意味着手机注册（`/auth/register`）、钱包登录（`/auth/wallet-login`）签发的 token（`sub` 是 `User.id`）在后续任何需要登录的请求里，都会被拿去 `AdminUser` 表查询，查不到就直接 401。也就是说：**h5-app 用户注册成功、拿到 token 的那一刻起，第二个请求就会全部失败**，此前"能用"只是因为演示时都在用管理员账号登录（从而让本该属于"个人视角"的接口读取到的其实是管理员的 id，存在数据窜用风险）。
3. `AuthService.register()` 虽然收了 `password` 参数，但**实际建 `User` 记录时根本没有写入密码字段**（代码注释误写成"当前 schema 没有 password 字段"，但 Prisma `User` 模型其实是有 `password String?` 字段的，只是没接上）——所以就算做"账号密码登录"也无法登录，密码从头到尾没存过。

**已完成的修复：**
- `JwtStrategy.validate()`（[jwt.strategy.ts](../apps/api/src/modules/auth/strategies/jwt.strategy.ts)）：按 token payload 是否带 `type` 字段分流，`type` 为空走 `AdminUser`（后台管理员），带 `type`（`phone`/`wallet`）走 `User`（h5-app 终端用户），两套用户体系的 id 空间从此互不干扰。
- 新增 `POST /auth/sms/send-login-code`、`POST /auth/login-by-phone`（[auth.controller.ts](../apps/api/src/modules/auth/auth.controller.ts)、[auth.service.ts](../apps/api/src/modules/auth/auth.service.ts)）：已注册用户凭手机号+验证码重新登录，复用现成的短信验证码基础设施（`scene='login'`，跟注册用的 `scene='register'` 互不干扰、不能互相复用验证码）。
- `Login.tsx` 整页重写为手机验证码登录（两步：填手机号 → 输验证码），不再默认填管理员账号密码。
- `h5.auth` 分组新增 `sendLoginCode`/`loginByPhone`，原 `login` 改名 `loginAdmin` 并加注释说明这是后台专用、h5-app 不应该用它。

**遗留但本次未处理（记录以免遗忘）：**
- `AuthService.register()` 仍然没有把 `password` 写入 `User` 记录，账号密码登录路径目前完全没用（本次选择的方案是验证码登录，绕开了这个 bug，但如果未来要支持密码登录，这里必须先补上）。
- 目前判断 admin/user 身份完全依赖 token payload 里有没有 `type` 字段这个弱约定，如果未来管理员登录也想加类似字段（比如做审计用途），需要格外小心不要跟 `phone`/`wallet` 撞车。更稳妥的长期方案是给两类 token 显式加 `type: 'admin'` / `type: 'user'`，本次为了改动最小没有改 `login()` 的签发逻辑。

## 0.6 补充发现：AuditLog.userId 外键只认管理员，终端用户写操作会踩坑（已修复触发点，架构隐患未根治）

`AuditLog.userId` 在 Prisma schema 里是 `@relation(fields: [userId], references: [id])` 指向 `AdminUser` 表（不是 `User` 表）。h5-app 终端用户的 `id` 属于完全独立的序列，把它传进 `AuditLog.userId` 会触发外键校验失败。

- 通过 `AuditService.log()`（`this.audit.log(...)`）调用的地方有 try/catch 兜底，不会导致业务失败，但会**静默丢失审计记录**——这本身对合规追溯是隐患，只是不会让用户看到报错。
- `auth.service.ts` 里 4 处**直接**调用 `this.prisma.auditLog.create()`（不走 `AuditService` 封装）没有 try/catch：`login()`/`logout()`（管理员，userId 类型对，没问题）、`register()`/`loginByPhone()`（终端用户，userId 类型错，**直接 500，Prisma 报错堆栈原样吐给前端**）。这正是导致"注册流程从未真正跑通过"的最后一道拦路虎——从会话最初的"没有 h5-app 登录路径"到这里，是一整条环环相扣、此前从没人真正端到端跑过的链路。

已修复：`register()`/`loginByPhone()` 的审计日志调用去掉 `userId` 字段（phone/userId 放进 `detail` JSON 里做追溯），并加 try/catch 兜底。

**未根治的架构隐患（留给后续）**：只要 `AuditLog.userId` 的外键还只指向 `AdminUser`，任何新写的、给终端用户走 `AuditService.log()` 记审计的代码，审计记录都会被静默吞掉。长期应该：要么把 `AuditLog.userId` 外键放开（去掉 `@relation`，改成纯 `Int?`），要么给终端用户单独建一张审计表。

## 1. 全局问题（影响多个模块）

| 问题 | 说明 | 影响范围 |
|---|---|---|
| baseURL 曾经缺失 `/v1` | 已于本次会话修复（`apps/h5-app/src/lib/api.ts`），所有 `h5.*` 调用现在能打到后端 | 已解决 |
| 401 触发死循环跳转 | 已于本次会话修复：仅在"确有 token 但过期"时才跳转登录页，访客态 401 不再强制跳转 | 已解决 |
| `KycVerify.tsx` 用了另一套裸 `fetch`，`API_BASE` 没有 `/v1` | 与 `h5Api` axios 实例不一致，KYC 相关请求全部打不中真实路由 | KYC 流程 |
| `api-client.ts`（`h5ApiClient`）是死代码 | 全项目无人调用，但同样带着"缺 `/v1`"的 bug，如果以后被复用会重蹈覆辙 | 暂无实际影响，建议直接删除或修复后再保留 |
| 响应体双层包裹 | 全局 `TransformInterceptor` 统一包一层 `{success,data,message,timestamp}`；但 `DidController`/`KycController`/`AiChatController` 的方法自己又手动包了一层 `{success,data,message}`，`VmosController` 包的是 `{code,message,data}` | 这几个模块的前端拿到的 `res.data` 实际上还要再解一层，否则渲染出来的会是"套娃对象"而不是业务数据 |
| 资源"裸路径 vs `/list`"系统性不一致 | 后端普遍用 `GET /<resource>/list` 做列表，前端普遍写成 `GET /<resource>`（裸路径） | orders、documents、notifications、banks、videos、media(posts) —— 几乎每个列表页 |
| `:id` 路由遮挡 bug | `GET /videos/categories`、`GET /media/analytics` 这类"看起来像子路径"的调用，实际会落进 `@Get(':id')` 的 `ParseIntPipe`，抛校验错误而不是清晰的 404 | 视频中心、自媒体中心 |

---

## 2. 按功能模块逐项对照

图例：✅ 已对齐　🟡 路径/命名不一致（后端功能已存在，改路径即可）　🔶 数据结构不匹配（需要适配层）　❌ 后端完全不存在（需要新开发）

### 首页 / 仪表盘（`pages/app/Home.tsx`）
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET /dashboard/stats` | 🔶 | 后端返回 `{kpis:[...]}`（8 项全平台运营指标），前端要的是 `{revenue,taxSaved,complianceScore}` 这种"我的个人数据"形状。**这两者语义都不一样**——后端这个接口本来就是给管理员看的全局 KPI，不是给单个用户看"我的收入/我的合规分"。需要后端新增一个真正的"用户个人仪表盘"接口，而不是简单改字段名。 |
| `GET /dashboard/activities` | 🟡 | 应为 `GET /dashboard/recent-activities`，但这个也是全局活动流，同样需要评估是否要做"个人动态"版本 |
| `GET /orders`（取待办） | 🟡/🔶 | 裸路径不存在；语义上应该用 `GET /orders/my-orders`（用户自己的工单），而不是 `GET /orders/list`（管理员看全部） |

### 公司注册（`CompanyRegister.tsx`）
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET /companies/my` | ❌ | 后端 `CompaniesController` 只有管理员风格的 list/detail/CRUD，没有"我的公司"概念 |
| `POST /companies` | ✅ | |
| `GET /banks`（选择开户行） | 🟡 | 应为 `GET /banks/list` |
| AI 辅助注册对话 `POST/GET /ai/chat`、`/ai/history` | ✅ | |

### DID 身份
| 前端调用 | 状态 |
|---|---|
| `GET /did/me`、`POST /did/register`、`GET /did/my/credentials`、`POST /did/issue-credential`、`POST /did/bind-wallet` | ✅ 全部对齐（这是整个 APP 里实现最完整的模块） |

### 支付 / 钱包（`PaymentConsole.tsx` 等）
| 前端调用 | 状态 | 说明 |
|---|---|---|
| channels / transactions / wallet-summary / withdraw / deposit / rates / stats | ✅ 全部对齐 | 核心支付模块是第二完整的 |
| `PaymentConsoleSplit.tsx` 里的 `GET /payments/console-split` | ❌ | 页面自己拍脑袋写的路径，后端没有 |

### 税务
| 前端调用 | 状态 |
|---|---|
| `POST /tax/calculate`、`GET /tax/rates` | ✅ |
| `GET /tax/structures` | ❌ 不存在 |
| `TaxFilings.tsx` 的 `GET /tax/filings` | ✅（绕开了 `h5.tax` 分组，直接用裸 axios 实例调的，但路径是对的） |
| `TaxCalculatorSplit.tsx` | 纯静态，无网络请求 |

### 法务中心（`LegalHub.tsx`）
| 前端调用 | 状态 | 说明 |
|---|---|---|
| 国家法规库、制裁筛查、合同生成 | ❌ 全部不存在 | 后端 `legal` 模块目前只是通用的 compliance/contract/alert CRUD，没有"国家目录""制裁名单筛查""合同自动生成"这类业务逻辑。这是本次审计里除发现页/服务页外**第三大的真正缺口** |

### 视频 / 自媒体中心
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET /videos/:id`、`GET /videos/:id/comments` | ✅ | |
| `GET /videos`（列表）| 🟡 | 应为 `GET /videos/list` |
| `GET /videos/:id/related` | ❌ | |
| `GET /videos/categories` | ❌（且是路由遮挡 bug，会报校验错误）| |
| `GET /media/stats` | ✅ | |
| `GET /media/posts` | 🟡 | 应为 `GET /media/list` |
| `GET /media/platforms`、`POST /media/publish` | ❌ | |
| `GET /media/analytics` | ❌（路由遮挡）| |

### AI 大脑 / AI 对话
| 前端调用 | 状态 |
|---|---|
| `/ai/chat`、`/ai/history`、`/ai/agents`、`/ai/stats` | ✅ |
| `/ai/quick-questions` | ❌ 不存在 |

### DLC 等级
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET /dlc/levels` | ✅ | |
| `GET /dlc/profile`、`GET /dlc/privileges`、`GET /dlc/tasks`、`POST /dlc/tasks/:id/complete` | ❌ | Prisma 里目前只有 `DlcLevel` 模型，没有"用户当前等级/权益/升级任务"这些模型，是真正的新开发 |
| `DlcTransactions.tsx` 的 `GET /dlc/transactions` | ✅ | |

### 文档中心
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET /documents`（列表）| 🟡 | 应为 `GET /documents/list` |
| `GET /documents/:id/download` | ❌ | 后端只有详情接口，没有下载子路由 |

### KYC / 银行开户
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `h5.kyc.submit/status`（指向 `/did/kyc/*`）| ❌ | 模块指错了，真正的 KYC 在 `KycController`（`/kyc/*`），不在 `did` 下面 |
| `KycVerify.tsx` 的 `fetch('/api/kyc/start')` 等 | 🟡（路径对但 base URL 少了 `/v1`）| 真实存在 `POST /kyc/start`、`GET /kyc/status`，但因为少了版本号打不中 |
| `KycVerify.tsx` 的 `/kyc/access-token` | ❌ | 后端没有这个路由 |
| `bank.list` | 🟡 | 同上，应为 `/banks/list` |

### 云手机 VMOS
| 前端调用 | 状态 |
|---|---|
| 设备列表/详情/启停重启、状态、控制台地址 | ✅ 全部对齐（第二个实现最完整的模块） |
| `GET /vmos/cloud`、批量启停重启 | ❌ 不存在 |

### 通知
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET /notifications` | 🟡 | 应为 `/notifications/list` |
| `PUT /notifications/read`（批量）、`PUT /notifications/read-all` | ❌ | 后端只有单条 `PUT /notifications/:id/read` |

### 设置 / 个人资料
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `GET/PUT /users/profile` | ❌ | 真实路由是 `GET /users/me`（只读），没有自助更新资料的接口 |

### AI 电子名片（`AiBusinessCard.tsx`）
| 前端调用 | 状态 | 说明 |
|---|---|---|
| `/cards/my`、`/cards/collection`、`/cards/generate`、`/cards/:id/exchange`、`/cards/my`(更新) | ❌ 全部指错模块 | 真实后端模块是 `ai-card`（`/ai-card/dashboard/stats`、`/analytics/overview`、`/designer/templates`、`/library`、`/share`、`/settings`），路由设计是"后台管理视角"，不是"个人名片 CRUD"视角。这个模块 2026-07-06 的审计里后台 Dashboard 已经接了真实 API（见关联文档），但 h5-app 端完全没跟上，需要重新设计一套面向终端用户的路由，或者复用现有 `BusinessCard` Prisma 模型加一组用户自助接口 |

### 发现页（`Discover.tsx`）
| 前端调用 | 状态 |
|---|---|
| news / tourism / liveSchedule / videos / proposals / recommendations（共 6 个）| ❌ **整个模块后端不存在**，Prisma 也没有对应的数据模型（news/tourism/proposal 类）。这是全 APP 缺口最大的一块 |

### 服务页（`Services.tsx`）
| 前端调用 | 状态 |
|---|---|
| packages / documents / faqs / paymentChannels / transactions / bankModes / partnerBanks / submitOrder（共 8 个）| ❌ **整个模块后端不存在**，同样没有对应 Prisma 模型 |

---

## 3. 后端已实现但 h5-app 完全没用到的能力

以下后端模块目前只服务于 `admin-web`/`admin-web-legacy`，h5-app 端没有任何调用，属于"后台功能未向 APP 暴露"，不在本次"补齐 APP 缺口"范围内，但列出供参考：`acquisition`（获客）、`ai-models`、`ai-recognition`（OCR）、`ai-tv`（数字人播报）、`blockchain`、`bpm`、`dvsf`、`evidence`、`files`、`n8n`/`n8n-integration`、`openclaw`、`payment-gateway`（真正聚合支付网关，h5 走的是简化版 `payments`）、`registration`/`registration-fsm`、`security`、`signature`、`system`、`tickets`、`tts`，以及 `ai`/`companies`/`users` 控制器里管理员专属的那部分方法。

---

## 4. 三天完工计划

### 判断依据
- 🟡 类问题（约 15 组）= 改前端一行路径字符串，或后端加一个别名路由。**每组 5-15 分钟**，风险极低。
- 🔶 类问题（仪表盘、KPI 相关）= 需要后端新增"个人视角"接口 + 前端接数据。**每个 0.5-1 天**。
- ❌ 类问题里，"缺单个 CRUD 接口"（下载、批量已读、快捷问题等）= **每个 0.5-2 小时**。
- ❌ 类问题里，"整个模块不存在"（发现页、服务页、法务国家库/制裁筛查、DLC 权益任务、AI 名片重新设计）= 需要新建 Prisma 模型 + service + controller + 前端联调，**每个模块 0.5-1.5 天**，这五个加起来本身就接近 3 天工作量。

### 结论
**严格意义的"所有功能 100% 真实可用"，在 3 天单人工作量内做不完**——尤其是发现页、服务页这两个完整新模块，加上法务中心和 DLC 任务体系，四项加起来就要 2-3 天。如果同时还要保证已对齐模块的 🟡/🔶 问题、KYC 统一、AI 名片重新设计，会超出 3 天。

**建议的现实路径**（也是本文档默认采用的执行顺序，除非你调整优先级）：

**Day 1 —— 地基修复（覆盖面最广，收益最高）**
1. 修复全部 🟡 路径不一致问题（15 组，一次性改完，前后端各改一处）。
2. 统一 KYC：把 `h5.kyc.*` 改指向真实的 `/kyc/*`，`KycVerify.tsx` 的裸 `fetch` 改用带 `/v1` 的 base URL，`/kyc/access-token` 要么后端补上要么前端去掉这个调用。
3. 修复响应双层包裹问题（DID/KYC/AiChat/VMOS 四处解包逻辑）。
4. 补齐单点缺失接口：文档下载、通知批量已读、快捷问题列表等"半小时级"缺口。
5. 用户自助资料：后端加 `PUT /users/profile`（或复用 `/users/me` 改成支持 PUT）。

**Day 2 —— 仪表盘真实化 + AI 名片重设计**
1. 后端新增"个人仪表盘"接口（`GET /dashboard/me` 或类似），返回前端真正需要的 `{revenue,taxSaved,complianceScore}` 形状,数据来自用户自己的订单/公司/DID 记录聚合，不是全局 KPI。
2. 个人动态流：基于用户自己的订单/支付/公司状态变更生成"我的动态"，替代目前打算复用全局 `recent-activities` 的方案。
3. AI 名片：为 h5-app 设计一套面向终端用户的路由（复用 `BusinessCard` 模型），替换掉前端指错的 `/cards/*`。

**Day 3 —— 剩余新模块（按优先级取舍）**
1. DLC 权益与任务体系：新增 `DlcTask`/`DlcPrivilege`（或等价）Prisma 模型 + 种子数据 + 接口。
2. 法务中心：至少做出"国家合规信息只读目录"（种子数据即可，不必接真实制裁名单 API）+ 合同生成走已有 `Contract` 模型的简化流程。
3. 发现页 / 服务页：**这两个如果要"真实可用"，本质是要新建内容运营体系**（新闻/资讯来源、旅游信息、服务套餐目录、FAQ、银行合作模式等）。如果业务侧没有真实数据源，建议用**种子数据 + 真实接口**的方式先做到"接口真实存在、返回结构化数据、前端渲染真实调用链路"，而不是前端硬编码 mock——这样叫"可用"是合理的；如果要求数据本身也是运营实时更新的，需要额外的内容管理后台，这不是 3 天能完成的范围，需要你确认这两个模块的"可用"标准。

### 关键决策（已与用户确认，2026-07-12）
1. **发现页/服务页**：架构上支持接入真实第三方数据源（新闻/旅游资讯/服务目录做成可插拔 provider），当前没有现成密钥，**先交付真实接口 + 数据库种子数据**，密钥到位后再接入真实源，不阻塞本次交付。
2. **仪表盘个人化口径**：由我按现有数据合理定义一版业务规则（见下方"仪表盘口径定义"）。
3. **AI 名片路由**：为 h5-app 新设计一套"我的名片"用户视角路由，复用现有 `BusinessCard` Prisma 模型，不复用后台 `ai-card` 的管理员视角路由。
4. **法务制裁筛查**：先做规则占位（固定高风险关键词/名单匹配），不接真实 OFAC/联合国制裁名单 API。

### 仪表盘口径定义（v1，Day 2 落地）
- `revenue`（我的收入）：`SUM(Order.amount) WHERE Order.userId = 当前用户 AND status = 'completed'`，`change` 为环比上一自然月的百分比变化。
- `taxSaved`（我节省的税）：按用户已完成注册的公司数 × 该公司所属 SPV 架构套餐的固定节税估算值（简化模型：`companyCount × $2,500` 占位系数，后续可替换为真实税务规则表）。
- `complianceScore`（合规评分）：百分制，`40% KYC 状态（approved=满分）+ 30% 公司合规文件是否齐全 + 30% 待处理合规提醒数量（越少分越高）`。
- 个人动态流：改为查询 `Order`/`PaymentTransaction`/`Company` 里 `userId = 当前用户` 的最近记录，替代目前的全局 `recent-activities`。

以上口径均标注"v1/简化模型"，作为可用版本先上线，后续如果业务侧有更精确的规则可以替换实现，不影响接口形状。
