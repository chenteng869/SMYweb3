# SMYweb3 项目开发实施计划 V2 (Trae AI 编程版)

> **版本**: V2 | **日期**: 2026-06-15 | **执行引擎**: Trae Solo AI
> **核心原则**: 批量并行生成，以 orders 模块为模板快速复制

---

## 一、项目真实状态（重新评估）

### 已完成（可直接复用的标杆）

| 模块 | 后端代码 | 前端页面 | 状态 |
|------|----------|----------|------|
| **Users 用户管理** | `users.service.ts` **369行**，含6大子功能(列表/详情/角色/风控/审计/会话) | List + Dashboard ✅ | **后端已实现，前端部分可用** |
| **Orders 订单工单** | `orders.service.ts` 有骨架 | **List(822行) + Tickets(580行) + Analytics(314行)** 完整CRUD | **前端标杆模板** |
| **Auth 认证** | auth.service.ts + JWT Strategy | Login 页面 | 基础可用 |

### 待开发（按文件数统计）

| 区域 | 文件数 | 说明 |
|------|--------|------|
| admin-web 占位页面 | **~150 个 .tsx** | 25个模块中除 orders/users 外全部是占位 |
| api 后端 Service | **~30 个 .service.ts** | 部分有骨架(如companies/banks)，多数需补全 |
| h5-app API对接 | **~18 个页面** | UI已有，需从Mock切换到真实API |

---

## 二、开发阶段总览（AI加速版）

```
┌─────────────────────────────────────────────────────────────┐
│  Stage 1: 基础修复 + 后端启动          预计 1-2 小时        │
│  → 修复编译错误 / 启动NestJS / 数据库迁移 / Swagger         │
├─────────────────────────────────────────────────────────────┤
│  Stage 2: 后端API批量生成              预计 2-3 小时        │
│  → 以users.service为模板，批量生成15个核心模块Service       │
│  → 并行Task: 3-4个子代理同时写不同模块                     │
├─────────────────────────────────────────────────────────────┤
│  Stage 3: 前端admin-web批量CRUD        预计 3-5 小时        │
│  → 以orders/List.tsx为模板，批量改写100+占位页面           │
│  → 并行Task: 按模块组分批，每批5个模块同时进行             │
├─────────────────────────────────────────────────────────────┤
│  Stage 4: H5端API对接 + 联调         预计 1-2 小时        │
│  → H5 api.ts封装 + 各页面替换Mock为真实请求               │
├─────────────────────────────────────────────────────────────┤
│  Stage 5: 高级模块(AI/区块链/KYC)      预计 2-3 小时        │
│  → Mock模式先跑通，预留真实集成接口                         │
└─────────────────────────────────────────────────────────────┘
总计预估：**9-15 小时纯编码时间**（约 2-3 个高强度工作日）
```

---

## 三、Stage 1: 基础修复与后端启动（1-2h）

### 目标
- admin-web 编译零错误 (`npm run build` 通过)
- NestJS 后端成功启动并连接数据库
- Swagger 文档可访问

### 步骤

#### S1.1 全量编译扫描（10min）
```bash
cd apps/admin-web && npx tsc --noEmit 2>&1 | head -100
cd apps/h5-app && npx tsc --noEmit 2>&1 | head -50
```
→ 收集所有 TypeScript 错误清单

#### S1.2 批量修复导入错误（20min）
已知错误模式（从已修复的11个Bug总结）：
- shadcn/ui 组件导入用小写文件名 (`button` 不是 `Button`)
- lucide-react 图标类型导出问题
- shared组件路径引用错误
- mock数据字段缺失

**策略**: 用一个 Task 子代理扫描所有 .tsx 文件，统一修复同类错误

#### S1.3 NestJS 后端启动（30min）
1. 配置 `.env.development` (数据库连接串)
2. `npx prisma generate` + `npx prisma migrate dev`
3. `npx prisma db seed` 导入种子数据(superadmin账号)
4. 启动 `npm run dev:api`，验证 `http://localhost:3001/api/docs`

#### S1.4 验证清单
- [ ] `cd apps/admin-web && npm run build` 零错误
- [ ] `cd apps/h5-app && npm run build` 零错误
- [ ] `curl http://localhost:3001/api/v1/health` 返回200
- [ ] 浏览器打开 `http://localhost:3001/api/docs` 可见Swagger

---

## 四、Stage 2: 后端API批量生成（2-3h）

### 核心发现
**`users/service.ts` 已经是一个完整的参考实现**（369行），包含：
- 分页列表 (search + filters)
- 详情查询 (include关联)
- 更新操作
- 统计聚合
- 子资源管理 (roles/risk/audit/sessions)

### 策略：模板复制法
以 `users.service.ts` 为模板，对每个模块：
1. 读取该模块对应的 Prisma Model 字段定义
2. 复制 users.service.ts 的模式
3. 替换表名/字段名/查询条件
4. 补充模块特有的业务逻辑

### 模块批次（按优先级）

#### Batch A: 最高优 — 核心业务（并行3个子代理，30min）

| # | 模块 | Prisma主模型 | Service方法数 | 特殊逻辑 |
|---|------|-------------|--------------|---------|
| A1 | **Companies** | Company | list/detail/create/update/delete/stats | 状态机: draft→pending→approved→active |
| A2 | **DID身份** | DidIdentity | register/list/detail/issueSbt/credentials | DID生成规则 did:zsdt:U... |
| A3 | **支付Payments** | PaymentTransaction | create/query/refund/reconcile | 状态机 + Mock支付策略 |

#### Batch B: 高优 — 常用管理（并行3个子代理，30min）

| # | 模块 | Prisma主模型 | 备注 |
|---|------|-------------|------|
| B1 | **Banks** | BankAccount | 简单CRUD + 交易记录 |
| B2 | **KYC审核** | KycRecord | 申请/审核(reject/approve) + Webhook接收 |
| B3 | **订单Orders** | Order | 补全 orders.service (当前可能不完整) |
| B4 | **税务Tax** | TaxRecord/Filing | 计算 + 申报列表 |
| B5 | **通知Notification** | Notification | 发送 + 模板管理 + 已读 |

#### Batch C: 中优 — 内容与文档（并行2个子代理，20min）

| # | 模块 | Prisma主模型 | 备注 |
|---|------|-------------|------|
| C1 | **Documents** | Document | 列表 + 版本 + 分类 |
| C2 | **Videos** | Video | 列表 + 分类 + 评论 |
| C3 | **Media** | MediaPost | 列表 + 排期 + 分析 |
| C4 | **DLC等级** | DvcTransaction/DlcLevel | 分红记录 + 等级配置 |
| C5 | **DVSF分红** | DvsfPool/DvsfRecord | 池管理 + 分红记录 |
| C6 | **Legal法务** | LegalCompliance/Contract | 合规检查 + 合同管理 |

#### Batch D: 低优 — 技术基础设施（并行3个子代理，40min）

这些模块主要是数据展示型，CRUD逻辑相似：

| # | 模块 | 页面数 | 复杂度 |
|---|------|--------|--------|
| D1 | **Blockchain** | 5 | 存证/签名/文件(预留Mock接口) |
| D2 | **OpenClaw** | 4 | Agent监控/编排(Mock) |
| D3 | **n8n工作流** | 4 | 编辑器/历史/模板(Mock) |
| D4 | **AI Models** | 5 | LLM路由/Provider/Prompt/Cost |
| D5 | **BPM流程** | 4 | 流程设计/运行/监控 |
| D6 | **Live直播** | 5 | 房间/多平台推流(Mock) |
| D7 | **Acquisition获客** | 15 | 最大模块，12个平台adapter已有框架 |
| D8 | **AI TV电视** | 8 | 文章/TTS/数字人/推流 |
| D9 | **AI Card名片** | 6 | 设计/库/分享/分析 |
| D10 | **Registration注册** | 4 | 国内/海外/合同/隐私 |
| D11 | **Command大屏** | 12 | 数据可视化看板 |
| D12 | **Security安全** | 10 | 安全事件/防火墙/漏洞 |

### 通用Service基类（一次性创建，所有模块共用）
```typescript
// apps/api/src/common/base/crud.service.ts (~80行)
// 提供 paginate / findById / create / update / softDelete 五个通用方法
// 每个模块Service继承此基类，只需补充特有业务逻辑
```

### Stage 2 交付物
- [ ] 30个模块 Service 全部可运行
- [ ] Swagger 中可见所有 API 端点
- [ ] 单元测试 `npm run test:api` 通过

---

## 五、Stage 3: 前端admin-web批量CRUD（3-5h）

### 核心模板
**`pages/orders/List.tsx`（822行）** 是唯一完整的CRUD页面，包含：
- StatCard 统计卡片区（4个指标）
- 搜索栏（关键词 + 状态筛选 + 日期范围）
- DataTable 表格（列定义/排序/操作按钮/分页）
- Dialog 新建/编辑弹窗（表单 + 校验）
- AlertDialog 删除确认
- 状态流转按钮（带颜色标识）
- 导出功能
- Toast 提示

### 改造策略：两步走

#### Step 1: 创建API服务层（一次性的，30min）
**文件**: `apps/admin-web/src/lib/api.ts`
→ 封装 axios 实例，为每个模块生成标准的 REST 调用方法
→ 参考 orders 的数据格式，统一返回 `{ data, meta }` 结构

#### Step 2: 批量改写占位页面（核心工作量，3-4h）

**执行方式**: 按 **模块组** 分批，每批派 **并行 Task 子代理**

##### Group 1: 核心业务组（并行3个代理，40min）
- Companies（8页）→ Dashboard/List/Banks/Directors/Financials/Compliance/Changelog/Shareholders
- Payments（4页）→ Channels/Rates/Transactions/Reconciliation
- DID（3页）→ List/Issue/Cards

##### Group 2: 用户扩展组（并行2个代理，30min）
- Users子页面（6页）→ Kyc/Roles/Risk/Audit/Sessions/Tags
- Banks（2页）→ List/Transactions

##### Group 3: 合规组（并行3个代理，40min）
- Tax（3页）→ Calculator/Filings/Rates
- DLC（3页）→ Distributions/Levels/Transactions
- Legal（3页）→ Alerts/Compliance/Contracts
- Documents（3页）→ List/Templates/Versions
- DVSF（3页）→ Pools/Records/Reports

##### Group 4: 内容组（并行2个代理，30min）
- Videos（3页）→ List/Categories/Comments
- Media（3页）→ List/Analytics/Schedule
- Notifications（4页）→ List/Settings/Templates/Broadcast

##### Group 5: 技术基础设施组（并行4个代理，60min）
这是最大的一批，但大部分是**数据展示型页面**，逻辑相似度极高：
- Blockchain（5页）、OpenClaw（4页）、n8n（4页）
- AI Models（5页）、BPM（4页）、Live（5页）
- AI-TV（8页）、AI-Card（6页）
- Registration（4页）、Command-大屏（12页）、Security（10页）
- Acquisition-获客（15页，最大但结构重复度高）

**技巧**: 对于 Acquisition 这种15个平台页面几乎相同的模块，AI只需要生成1个完整模板，然后复制14次换标题和数据源即可。

### Stage 3 交付物
- [ ] admin-web 所有页面 `npm run build` 零错误
- [ ] 浏览器逐页访问无白屏
- [ ] 至少核心模块(Companies/Users/Payments/DID/Orders)的CRUD可操作
- [ ] 其余模块至少展示正确数据和统计卡片

---

## 六、Stage 4: H5移动端API对接（1-2h）

### 当前状态
- H5 UI 完成 ~70%
- 数据全是 Mock（localStorage/MockStore）
- API 对接率 0%

### 步骤

#### S4.1 H5 API 服务层（20min）
**新建**: `apps/h5-app/src/lib/api.ts`
→ axios 实例 + 拦截器(token自动附加/401跳转)
→ 封装 user/did/payment/company/bank/ai/notification/document 各模块调用

#### S4.2 逐页替换Mock数据（并行2个代理，40min）

**高优先页面**（用户日常使用）:
| 页面 | 替换内容 |
|------|----------|
| Home 首页 | 用户信息/统计数据 → `/user/profile`, `/stats` |
| Profile 我的 | 个人信息/DID状态/会员等级 |
| PaymentConsole 全球收款 | 支付渠道列表 → `/payment/channels`，创建订单 → `/payment/create` |
| DidIdentity DID身份 | DID信息/SBT凭证 → `/did/my`, `/did/my/credentials` |
| AiChatDetail AI对话 | 对话接口 → `/ai/chat` |
| Notifications 通知 | 通知列表 → `/notifications` |

**中优先页面**（功能补充）:
| 页面 | 替换内容 |
|------|----------|
| CompanyRegister 公司注册 | 注册提交 → `/company/register` |
| BankAccount 银行账户 | 账户列表/添加 → `/bank/accounts` |
| DocumentCenter 文档中心 | 文档列表/下载 → `/documents` |
| Settings 设置 | 个人信息修改 → `/user/profile` (PUT) |

**低优先页面**（保持Mock或骨架）:
- TaxCalculator（计算逻辑已在本地完成）
- LegalHub/VideoCenter/MediaCenter/AiBusinessCard（展示型，可延后）

#### S4.3 联调验证（20min）
- H5端登录流程打通
- Token刷新机制验证
- 各核心页面数据正常加载

### Stage 4 交付物
- [ ] H5 登录 → 首页 → 各子页面链路通畅
- [ ] 核心6个页面使用真实API数据
- [ ] 移动端 Chrome/iOS Safari 测试通过

---

## 七、Stage 5: 高级模块（2-3h）

### 5.1 KYC合规（Mock审核模式，30min）
- 后端: KycRecord CRUD + 管理员审核接口(approve/reject)
- 前端: admin-web Kyc审核页面 + H5 Kyc提交页面
- 预留 Sumsub Webhook 接口（未来接入时只需填API Key）

### 5.2 AI能力矩阵（1h）
- **LLM路由**: 完善 ai-models/llm/ 下已有的 Provider 框架(OpenAI/Anthropic/DeepSeek/Qwen)
- **对话接口**: `POST /ai/chat` → Router选择模型 → 调用LLM → 返回流式响应
- **Token计费**: 每次 API 调用记录 token 用量和费用到 AiModelCostRecord
- **H5对接**: AiChatDetail 页面接入真实对话

### 5.3 区块链集成（Mock模式，30min）
- DID注册: 数据库记录 + 返回模拟 txHash（`mock_tx_{timestamp}`）
- SBT铸造: 同上，数据库记录凭证
- 存证: 文件SHA256记录到 BlockchainEvidence 表
- 所有接口保留真实链上调用位置（注释标注 `// TODO: 生产环境启用`）

### 5.4 第三方服务配置（30min）
- 更新 `.env.example` 添加所有第三方服务的变量模板
- 每个服务添加 Mock/Live 开关（如 `PAYMENT_MODE=mock|live`）
- 确保 Mock 模式下全部功能可演示

### Stage 5 交付物
- [ ] KYC Mock审核流程跑通
- [ ] AI对话可用（至少接入DeepSeek）
- [ ] DID/SBT Mock操作可用
- [ ] 所有Mock/Live开关就绪

---

## 八、时间总览

| Stage | 内容 | AI耗时 | 并行度 | 人工配合 |
|-------|------|--------|--------|----------|
| **S1** | 基础修复+后端启动 | 1-2h | 串行 | 准备PostgreSQL |
| **S2** | 后端API批量生成 | 2-3h | 3-4代理并行 | 无 |
| **S3** | 前端admin-web批量CRUD | 3-5h | 3-4代理并行 | 无 |
| **S4** | H5 API对接联调 | 1-2h | 2代理并行 | 手机测试 |
| **S5** | 高级模块(KYC/AI/区块链) | 2-3h | 2-3代理并行 | 提供API Key(可选) |
| **合计** | | **9-15h** | | |

### 一个典型的高强度工作日节奏
```
09:00-11:00  S1+S2前半 (基础修复 + Batch A/B 核心API)     ← 2h
11:00-12:30  S3 Group 1+2 (Companies/Payments/DID/Users)   ← 1.5h
12:30-13:30  午休
13:30-15:30  S3 Group 3+4+5 (剩余全部前端页面)            ← 2h
15:30-17:00  S2后半 + S4 (剩余API + H5对接)                ← 1.5h
17:00-18:30  S5 (KYC/AI/区块链高级模块)                    ← 1.5h
18:30-19:00  全量构建验证 + 问题修复                       ← 0.5h
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
单日极限产出: ~9.5小时纯编码 → 可完成 S1-S5 全部
分两天舒适节奏: Day1=S1+S2+S3, Day2=S4+S5+联调
```

---

## 九、立即开始

**下一步**: 从 Stage 1 Step 1 开始 — 全量编译扫描，收集错误清单，然后批量修复。

执行命令:
```bash
# 1. 扫描 admin-web 编译错误
cd apps/admin-web && npx tsc --noEmit 2>&1 | grep "error TS" | head -50

# 2. 扫描 h5-app 编译错误
cd apps/h5-app && npx tsc --noEmit 2>&1 | grep "error TS" | head -30

# 3. 尝试启动 api 后端
cd apps/api && npm run dev:start 2>&1 | head -30
```

---

*V2 计划结束 — 基于 Trae AI 编程效率重新评估*
*上一版(V1)的问题：按人工手写代码速度估算，严重低估了AI批量生成能力*
