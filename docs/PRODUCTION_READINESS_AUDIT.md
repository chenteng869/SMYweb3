# 全项目生产就绪度审计

更新时间：2026-07-12
范围：apps/api 全部后端模块 + apps/h5-app + apps/admin-web / admin-web-legacy
方法：8 个并行只读代码审计（AI/知识库、萨摩亚公司注册、直播短视频、全球支付、DID+加密资产+交易所、后台重型模块、安全合规、两个admin前端），逐条给出文件路径佐证

## 0. 结论先行

这个项目目前处于"**UI 和数据模型的完成度远高于真实业务执行逻辑**"的状态。几乎每个功能域都遵循同一种模式：数据库表设计得很完整、CRUD 接口齐全、管理后台页面能展示数据——但"业务真正发生"的那一步（真实调用第三方、真实推流、真实转账、真实审核）要么是 TODO 占位，要么是精心写好但从未被接入调用链的"孤儿代码"。

这不是"差一点点配置就能上生产"的状态，而是需要**先做架构整合决策（哪些并行实现留哪个），再补第三方账号，最后把断掉的调用链接起来**。以下按严重程度和影响面排序。

---

## 1. P0 — 阻断核心业务/涉及资金安全/合规红线

### 1.1 全球支付：渠道路由架构 **已打通（2026-07-13）**，仍缺真实密钥
- 存在两套独立的支付系统：`apps/api/src/modules/payments` 下 `payments.controller.ts`/`payments.service.ts`（h5-app 在用的简化账本：充值/提现/汇率/对账）和同目录另一套 `payment.controller.ts`/`payment.service.ts`（真正对外暴露 `/payment-gateway/*` 路由的"聚合支付网关"，是 git 未提交的半成品重构）。这次只动了后者，两套系统暂未合并——决策：h5-app 的余额/充值/提现 UI 面板继续用旧账本，`/payment-gateway/*` 作为真实第三方渠道对接的统一入口，后续再评估是否需要合并。
- **根因已定位并修复**：5 个真实渠道适配器（`strategies/{stripe,usdt-trc20,pix,grabpay,wire}.strategy.ts`）实现的是较早版本的 `IPaymentProvider` 接口，而 `PaymentService`/`PaymentProviderFactory` 实际用的是另一套更新的 `PaymentProvider` 接口——两套接口方法名、参数形状完全不同，导致 5 个真实适配器虽然代码写得很完整、也在从未被调用的 `StrategyFactory` 里正确注册了，却从未接入实际生效的 `PaymentProviderFactory`（那里以前**只注册了 `MockPaymentProvider`**）。新增 `providers/legacy-strategy-bridge.ts` 做接口形状转换（不改动任何支付逻辑本身），新增 `providers/legacy-provider-registrar.ts` 把 5 个真实适配器桥接注册进 `PaymentProviderFactory`。
- **顺带修复的另外 3 个真实 bug**（都是这次接线验证时才暴露出来的，此前从未被真正测试过）：
  1. `PaymentService` 以前在构造函数里固定选一次 Provider（`this.provider = factory.getDefault()`），意味着哪怕渠道全部接好了，**全应用同时只能有一个支付渠道生效**。改为按每笔订单的渠道字段实时解析（`resolveProvider()`），create/webhook/refund/查询状态四处调用点全部改造。
  2. 公开 API `/payment-gateway/create` 校验的 `CreatePaymentDto` 用的字段名是 `channel`（如 `'STRIPE'`），但内部 `createOrder()` 读的是 `paymentMethod`（如 `'stripe'）——两者从未映射，导致哪怕后端渠道全部接好，**外部调用方通过公开 API 指定渠道也从未生效过**。已在 `createPayment()` 兼容层里补上映射。
  3. `refund()`/`syncOrderStatus()` 传给第三方 Provider 的是我方业务订单号 `order.orderNo`，而不是第三方侧真实的交易 ID `order.providerOrderId`——对 Mock 无所谓，但对接真实 Stripe/TronGrid 后，用错误的 ID 去查/退款必然失败。已改为优先用 `providerOrderId`。同时修了 `RefundDto.paymentId` 被错误标成必填、和 `/:id/refund` 路由"URL 提供 id"的设计冲突的问题，以及 `createOrder()` 返回创建时的旧对象快照（没反映第三方下单结果）的问题。
  4. `verify-webhook` 调试端点此前是硬编码 `return {valid: true}` 的假实现，现在真正委托给对应渠道验签。
- **端到端验证**：用真实用户依次对 mock/stripe/usdt/pix/grabpay/wire 六个渠道创建订单，均正确路由到各自渠道并生成渠道风格的第三方订单号（如 Stripe 的 `pi_mock_...`、GrabPay 的 `gp_session_...`、Wire 的 `WIRE-20260712-...`），数据库 `provider`/`providerOrderId`/`status` 字段全部正确；对 stripe 渠道订单发起退款，正确路由到 Stripe 适配器并生成 `re_mock_...` 格式退款 ID。所有渠道目前跑的是各自适配器自带的"未配置真实密钥时自动降级为 mock"分支（`isMockMode()`），行为安全、不会因为接线而在没密钥的情况下误发真实请求。
- **仍未做，需要业务侧配合**：
  - 申请 Stripe/TronGrid/Asaas(Pix)/GrabPay 真实账号密钥并配置到环境变量——代码侧已经能在拿到密钥后直接切到真实模式，不需要再改代码。
  - USDT-TRC20 的 `validateWebhookSignature` 仍是占位（`return true`），但该适配器的 `handleWebhook` 本身会重新查链上交易(TronGrid `gettransactionbyid`)核对收款地址和确认数，不是完全不设防；如果要接第三方 webhook 推送服务，需要先明确其签名机制才能实现真正的 HMAC 校验。
  - h5-app 侧 `deposit`/`withdraw`/`reconciliation`（旧账本系统）：`withdraw` 仍只建一条 `pending` 记录、无真实转账；`reconciliation` 对账仍用 `Math.random()` 伪造平台方数据；汇率仍是人工维护、无自动更新——这些都在旧账本系统里，本次未动。
  - 两套支付系统是否合并、`registration-fsm` 之类的状态机是否要接入支付订单状态，留待后续架构评审。

### 1.2 AML 制裁筛查：~~永远返回"通过"~~ **已修复（2026-07-12）**
- ~~`aml-screening.service.ts` 里 `isMatch`/`isPep`/`isBlacklisted` 三个关键判断硬编码为 `false`~~
- **现状**：新增 `sanctions-list.service.ts`，真实同步 OFAC SDN（美国财政部，19143条）+ UN Security Council Consolidated List（联合国安理会，1002条），两个都是免费公开数据源，本地存库后做姓名标准化 + 精确/模糊匹配（Levenshtein 编辑距离）。`aml-screening.service.ts`（KYC流程）和 `legal.service.ts`（法务中心）两处调用点均已接入，不再受 `mockMode` 短路。已用真实命中案例（`BANCO NACIONAL DE CUBA`）和正常案例端到端验证通过。
- **仍未覆盖**：EU 官方制裁名单、UK 官方制裁名单（需另接免费数据源或付费供应商）；PEP（政治敏感人物）库和负面新闻检查仍是占位（这两类通常只有付费供应商如 Refinitiv/Dow Jones 才有可靠数据源，免费公开数据不够用）。
- 管理员可通过 `POST /kyc/sanctions/sync` 手动触发名单刷新，`GET /kyc/sanctions/status` 查看同步状态，尚未接入定时任务，建议按需人工刷新或后续加 `@nestjs/schedule` 定时同步。

### 1.3 会话管理/强制下线机制 **已修复（2026-07-12）**
- ~~全仓库搜索 `userSession.create`/`loginHistory.create` 零结果，登录流程从未写入这两张表~~
- **现状**：管理员/手机验证码/注册/钱包签名 4 个登录入口现在都会真实写入 `UserSession` + `LoginHistory`。`TokenBlacklistService` 新增"用户级失效时间戳"机制（不依赖存储原始 token），`terminateSession`/`terminateAllUserSessions` 真正调用它，配合 `JwtAuthGuard` 里对 `payload.iat` 的校验，管理员强制下线后该用户此前签发的所有 token 立即失效，不用等自然过期。已端到端验证：同一个 token 在强制下线前 200、下线后立即 401。
- 顺带修复：`UserSession`/`LoginHistory` 补了 `userType` 字段（之前没区分 AdminUser 和 User 两套 id 空间）；"强制下线"接口之前谁都能调，现在限定仅管理员。

### 1.4 萨摩亚公司注册（核心业务/收入来源）：前后端链路 **已打通（2026-07-13）**
- 已修复：h5-app `handleSubmit` 改为调用新增的 `POST /registration/overseas/apply`，法域(`jurisdictionCode`)、套餐(`packageType`)、AI 对话记录(`chatContext`)、上传文件信息(`documents`) 全部落到 `OverseasRegistration` 表（`packageType`/`chatContext` 序列化进 `notes`，`documents` 序列化进 `attachments`）；新增 `GET /registration/overseas/my`（h5 终端用户视角，仅返回 `@CurrentUser()` 自己的记录，`userId` 强制取当前登录用户、不信任前端传参防越权）。
- 已修复：`OverseasJurisdiction` 表播种了 4 条法域数据（samoa_spv/hong_kong/singapore/bvi），前端"选方案"步骤改为真实拉取 `GET /registration/overseas/jurisdictions`。
- 已修复：AI 辅助注册的 `agentId` 从无效的字符串 `'agent_005'` 改为播种数据里真实存在的 `AiAgent` 记录（id=1，"太初国链AI注册官"）。
- 端到端验证：register→sms验证码→login→GET jurisdictions→POST apply→GET my 全链路用真实用户跑通，`OverseasRegistration` 记录正确落库并能查回。
- **仍未做**：文件上传仍是纯前端假动作（`handleUpload` 只 `setUploads` 一个假文件名，未接 MinIO/OCR 真实上传接口）；`registration`/`registration-fsm` 状态机模块与这条 h5 入口仍未打通（新 `apply` 端点直接落库为 `pending`，没有走 DRAFT→SUBMITTED→PENDING_REVIEW 的合法状态跃迁）；无任何第三方政府注册局 API 对接，纯人工后台维护状态。

### 1.4.1 排查过程中顺带发现并修复的两个全局性 bug（与萨摩亚注册无关，但影响全应用）
- **`token` 全局脱敏 bug（严重）**：`data-masking.interceptor.ts` 的全局拦截器把所有响应里字段名为 `token`/`accessToken`/`refreshToken` 的值统一替换成 `"******"`——包括 `/auth/login`、`/auth/register`、`/auth/wallet-login` 返回给客户端本该用来鉴权的真实 JWT。也就是说**只要这个拦截器在跑，全应用任何用户都拿不到真实登录态**，这是排查萨摩亚注册流程时才发现的（登录后请求 401，一路查到发现 token 字段被吞了）。已修复：把 `token`/`accessToken`/`refreshToken` 从脱敏字段列表移除，保留 `password`/`passwordHash`/`secret` 继续脱敏。
- **Date 字段全局序列化 bug（严重）**：同一个拦截器递归脱敏时对 `typeof value === 'object'` 的字段一律深拷贝，但 JS 的 `Date` 实例本身是 object 且没有自己的可枚举属性（`Object.keys(new Date())===[]`），递归后被拍扁成空对象 `{}`——**全应用任何接口返回的 `createdAt`/`updatedAt`/`submittedAt`/`completedAt` 等时间字段全部丢失**，只返回 `{}`。已修复：`maskSensitiveData` 遇到 `Date` 实例直接返回原值、不递归。
- 两个 bug 都在同一个全局拦截器里，此前没人发现是因为大部分前序验证走的是数据库直查或没有细看响应里的 `token`/时间字段是否真实可用。建议全量回归一遍所有已声称"已修复/已打通"的模块，确认没有因为这两个 bug 而误判为正常。

---

## 2. P1 — 影响核心用户体验/技术债导致后续开发容易踩坑

### 2.1 AI 供应商：存在三套并行实现，两套是完全没接线的死代码
- `apps/api/src/modules/ai-models/llm/providers/*`：代码质量最高的一套（真实 OpenAI/Anthropic/Qwen/DeepSeek SDK，含重试/流式/embedding/健康检查），但 `LlmProviderFactory` **全仓库无任何模块注入使用**，是完全孤立的死代码。
- `apps/api/src/modules/ai/providers/*`：另一套独立实现（真实 fetch 调 DeepSeek + Mock），同样未被注册使用。
- 真正生效的第三套：`ai.service.ts` 内部自建一个简易 `Map`，直接读环境变量、用原生 `fetch` 调用。**后台 `AiModelProvider`/`AiModelInstance` 表的配置改了完全不生效**，管理员在后台"切换供应商"是假操作。
- `.env` 目前只配置了 `DEEPSEEK_API_KEY`，Qwen/OpenAI/Anthropic 的 key 都没有——即使配了，因为死代码没接线，也不会生效，必须先做代码层面的整合。

### 2.2 知识库不是真正的 RAG
- `AiKnowledge.embedding` 字段存在但从未被写入，检索逻辑是 `take:5 orderBy updatedAt desc`（取最新5条塞进 prompt），跟用户问题没有语义匹配。目前是"能存文本"，不是"能做知识检索问答"。

### 2.3 短视频转码链路有真实代码 bug，不只是缺配置
- MinIO 未配置会直接导致上传接口报错（`.env` 完全没有 `MINIO_*` 变量，生产模板里密钥也是占位符 `CHANGE-ME`）。
- **即使配置好 MinIO，转码流程本身也跑不通**：`uploadVideo()` 用 `setTimeout(1000ms)` 异步触发转码，但紧接着同步执行的清理逻辑会在转码真正开始前就删除临时文件；`transcodeVideo()` 内部查找源文件靠"扫描目录随便挑一个 mp4"而不是按 videoId 精确匹配，并发上传下会转错文件甚至找不到文件。需要重写这段逻辑才能让多清晰度 HLS 真正生成。

### 2.4 后台"精美"模块的执行引擎是空的
- **BPM 流程引擎**：`startInstance()` 只建一条状态记录，不解析流程定义节点、不自动生成任务、不自动流转——是纯状态记录，不是真正的流程引擎。
- **OpenClaw 智能体**：编排基础设施（状态机/队列/重试/心跳）是真实的，但具体执行策略（如获客Agent）文件头自己写着"当前为模拟实现"，是"真车空转"。
- **acquisition 获客采集**：最讽刺的发现——`youtube-real.adapter.ts`、`douyin-real.adapter.ts`、`xiaohongshu-real.adapter.ts` 等六个真实平台适配器（真实 OAuth + 官方 API 调用）**写好了但完全没有被注册进 DI 容器**，实际运行的是同名去掉"-real"后缀的 Mock 版本，产出的线索数据 100% 是随机生成的假数据。
- **n8n / n8n-integration**：有真实对接 n8n 实例的代码，但请求失败或未配置 `N8N_URL` 时会静默降级到 mock 数据，不会报错，容易被误以为"能用"。

---

## 3. P2 — 需要真实第三方基础设施，工作量大，建议单独立项

### 3.1 直播：只是直播间的壳子，不能真正开播
- `startLive()`/`endLive()` 只是翻转数据库状态字段，**不生成任何真实推流地址**。文档注释宣称对接"火山引擎 LivePush SDK"，但四处调用点全是 `// TODO: 实际调用火山引擎 LivePush API`，`buildPushAddresses()` 只是字符串拼接假地址。
- 没有开播/下播 webhook，`LiveAnalytics` 统计表从未被写入过（全库搜索零 `.create`）。
- 需要：真实接入云直播服务商（阿里云/腾讯云/火山引擎）、真实推流鉴权、开播下播事件回调、观众数上报通道。

### 3.2 AI-TV 数字人播报：核心播报流水线是空壳
- 新闻抓取是"模拟抓取"返回随机数；AI改写是硬编码模板字符串，未调用任何 LLM；TTS 环节写死 `mockAudioUrl`，完全没调用项目里其实已经真实实现好的 `apps/api/src/modules/tts/volcengine-tts.service.ts`（这个 TTS 服务本身是真实可用的，只是没被 ai-tv 模块引用）；推流同样只是改数据库字段。

### 3.3 区块链 / DID / 加密资产：核心服务是真实实现，缺链上部署 + 私钥
- 好消息：`blockchain.service.ts` 用 ethers.js v6 真实封装了 DID/SBT/存证的链上交互方法，不是"永远mock"，配置齐 `BLOCKCHAIN_RPC_URL`/`BLOCKCHAIN_PRIVATE_KEY` 即可走真实分支。合约源码（`contracts/*.sol`）已存在。
- 但缺：合约从未部署上链（无部署脚本/已部署地址记录）；`.env.production.template` 的合约地址变量名和代码实际读取的变量名**对不上**，需要先修正命名。
- DVSF 资金池：分红计算逻辑真实，但只是给数据库字段加数字，**没有真实资产托管**，是纯记账游戏。
- 提现（withdraw）：入金有真实链上校验通路，出金完全是人工在后台处理，无自动化打款引擎。
- **"萨摩亚交易所"对接：代码层面完全没有开始**，全库搜索只找到两份纯 UI/架构设计文档（`docs/architecture/MSB-EXCHANGE-Web3-ecosystem-integration.md`、`docs/product/crypto-exchange-product-analysis.md`），没有撮合引擎、订单簿、交易对、任何交易所 API 对接代码。好在 `WalletBalance` + `LedgerEntry`（幂等键、双向记账）这套账本模型已经是一个规范的"交易所式记账底座"，可以作为后续对接的地基，但交易所本身需要从零设计。

### 3.4 自媒体发布：完全没有对接第三方平台
- 只是本地记录一条"发布计划"，没有任何抖音/快手/视频号开放平台的 OAuth/素材上传/发布 API 调用。

---

## 4. P3 — 架构清理（不阻断业务，但拖慢后续开发）

- **admin-web-legacy 已事实废弃**：技术栈（Next.js14+antd）和业务域（cex/dex/defi/ido等加密交易所后台）跟当前 admin-web（Vite+React19，公司注册/DID/DLC等真实业务）完全不重叠，最后提交在 2026-06-12 之后再无变更。建议标记废弃，后续清理，不要再投入精力。
- **admin-web 完成度不错**：213 个页面文件里约 90%（191个）已经在调用真实 API，主要还是 mock 的集中在"大屏/指挥中心"这类可视化展示页面（10余个）。
- **payments vs payment-gateway 需要整合决策**：见 1.1，这是最优先要做的架构决策，因为它直接决定后面怎么补支付渠道。
- **files 模块是孤儿 API**：功能完整（对接 MinIO），但各业务模块（videos/documents/evidence）都各自直接调用 MinioService，没人调用 files 模块本身的接口。

---

## 5. 建议的处理顺序

不建议一次性全面铺开（8个领域同时动手会互相打架、难以验证）。建议按"资金安全 → 核心业务 → 技术债清理 → 第三方对接"的顺序：

**第一批（先做，风险最高/影响面最广）**
1. 支付网关架构决策 + 接线（1.1）——涉及真金白银，必须先做对
2. AML 筛查补真实逻辑或至少去掉误导性的 `mockMode=false` 标注（1.2）——合规红线
3. 会话强制下线机制补全（1.3）——安全底线
4. AI 供应商三套实现做整合，只留一套接入 ai-models 后台配置（2.1）——影响所有 AI 功能的可维护性

**第二批（核心业务补完整）**
5. 萨摩亚公司注册前端提交链路重新打通到 registration-fsm + 真实文件上传（1.4）——这是收入来源，优先级实际上应该很高，但涉及前后端联调工作量大，放第二批是因为需要先有干净的 AI/文件上传基础设施
6. 短视频转码 bug 修复 + MinIO 配置（2.3）
7. 知识库补真实检索能力（2.2，可以先做简单的关键词全文检索过渡，向量检索留到有真实需求再上）

**第三批（需要外部资源，建议单独立项排期）**
8. 直播真实推流对接（3.1）
9. AI-TV 播报链路打通（TTS已现成，需要接线 + 真实新闻源 + LLM改写）（3.2）
10. 区块链合约部署上线（3.3）
11. 萨摩亚交易所对接（3.3，全新开发，工作量最大，建议单独立项设计）

**随时可做（清理性质，不阻断其他工作）**
- admin-web-legacy 标记废弃
- payments/payment-gateway 表和路由整合
- acquisition 真实适配器接入 DI 容器（代码已经写好，只是没注册，性价比很高的一项）
