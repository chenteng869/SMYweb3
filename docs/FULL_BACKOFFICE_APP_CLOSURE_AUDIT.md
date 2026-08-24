# 后台与 APP 功能闭环全量审计

更新时间：2026-07-06

## 审计结论

当前项目不能认定为“后台功能全部开发完毕”。后台菜单、APP 入口、后端模块三者存在大量不对齐：部分页面是 UI 壳，部分后端是基础 CRUD 或 TODO，部分前端仍使用静态数据。后续交付标准统一为：页面可操作、API 有真实服务、数据来自数据库或真实第三方、错误态可见、浏览器验证通过。

## 闭环判定标准

- 真实闭环：后台/APP 页面调用真实 API，后端 controller + service + 数据库/第三方集成存在，浏览器操作能成功或给出明确业务错误。
- 半闭环：有页面和 API，但核心执行逻辑不完整，例如仅 CRUD、TODO、未接第三方、缺执行引擎。
- 空壳：页面使用 mock/static 数据，后端固定返回 mock/空数组/null，或没有 service。

## P0 空壳/高风险模块

| 模块 | 当前证据 | 状态 | 处理策略 |
| --- | --- | --- | --- |
| AI 电子名片 | `apps/admin-web/src/pages/ai-card/Dashboard.tsx` 原有 MOCK_STATS/MOCK_CARDS/MOCK_ACTIVITIES；`apps/api/src/modules/ai-card` 原只有 controller/module，无 service | Dashboard 已接真实 API，其余页面待闭环 | 已完成 Dashboard 真实登录 + API 200 + 浏览器渲染验证；继续整改 Designer/Library/Share/Analytics/Settings |
| n8n 工作流 | 后端有 n8n 模块，但需逐项清理 TODO 与真实执行逻辑 | 半闭环高风险 | 第二优先级：审计 workflow CRUD、执行历史、模板、触发器 |
| OpenClaw 智能体 | 有 agents 目录，但需验证执行引擎是否真实可跑 | 半闭环高风险 | 第三优先级：验证 orchestrate/marketplace/finetune/monitor |
| AI 大模型集成 | 有 ai-models 与 provider，但需验证模型路由、成本、Prompt 页面是否真实调用 | 半闭环高风险 | 和 AI 大脑一起打通真实 LLM 调用链 |
| BPM 工作流 | 有 bpm module，但页面与实际流程建模/运行需验证 | 半闭环风险 | 按流程定义、实例、任务、监控四段审计 |
| 大屏/安全/获客/直播/AI-TV | 菜单多、页面多，可能存在展示型页面 | 风险待定 | 做页面/API 对照清单后逐项归类 |

## APP 对齐缺口

APP/H5 暴露的功能包括：首页、发现、服务、AI 大脑、个人中心、税务、法务、视频、自媒体、AI 对话、公司注册、支付、银行、DLC、文档、设置、通知、DID、AI 名片、VMOS。后台菜单还包含大量 APP 没有直接入口的模块；后台也缺少对 APP 功能的统一运营视图。

## 本轮已修复

- 后台 AI 电子名片 Dashboard 不再展示默认 mock 名片。
- 新增 `apps/api/src/modules/ai-card/ai-card.service.ts`，从 Prisma `BusinessCard` 表读取统计、名片库和活动。
- `apps/api/src/modules/ai-card/ai-card.controller.ts` 改为调用 service。
- `apps/api/src/modules/ai-card/ai-card.module.ts` 注入 service 和 PrismaService。
- `apps/admin-web/src/lib/api.ts` 统一本地开发 API 到 `http://localhost:3001/api/v1`，避免误打 8080 Docker/nginx 旧网关。
- `apps/admin-web/src/pages/ai-card/Dashboard.tsx` 改为调用 `api.aiCard.dashboard.stats()`、`api.aiCard.library.list()`、`api.aiCard.share.logs()`。
- `apps/admin-web/vite.config.ts` 限定 Vite 依赖扫描入口并忽略 `android/dist` 构建产物，避免 dev server 扫到 Capacitor 旧产物导致依赖扫描失败。
- `apps/api/src/common/guards/api-key.guard.ts` 修复全局 API Key guard 与 JWT 请求冲突：带 Bearer JWT 的后台/APP 请求不再要求 `X-API-Key`。
- `apps/admin-web/src/pages/ai-card/Dashboard.tsx` 补齐统一 API 响应 envelope 解包，修复 `cards.map is not a function` 渲染错误。

## 下一步整改队列

1. 完成 AI 电子名片其余页面：Designer、Library、Share、Analytics、Settings 全部接真实 API。
2. 建立全后台页面到 API 的自动审计脚本，输出每个页面是否含 mock、是否调用 `api.*`、是否有对应 controller。
3. 整改 n8n：先清 TODO，再跑浏览器页面和接口验证。
4. 整改 OpenClaw：验证 agent executor/orchestrator/pool 是否真实执行任务。
5. 整改 AI 大脑 + AI 大模型：打通 APP AI 对话、后台对话消息、模型配置、成本统计。
6. 整改 BPM：流程建模、运行、监控、分析逐项闭环。
7. 再覆盖公司注册、DID、KYC、支付、税务、法务、视频、自媒体、文档、通知、订单工单、DLC/DVSF、银行等业务模块。

## 验证记录

- `npm run build:api`：通过。
- `npm run build:admin`：通过，只有 chunk 体积 warning。
- API 直连验证：真实登录 `admin/admin123` 后，`/api/v1/auth/profile`、`/api/v1/ai-card/dashboard/stats`、`/api/v1/ai-card/library?limit=8`、`/api/v1/ai-card/share/logs?limit=12` 均返回 200。
- 浏览器验证 `http://localhost:5280/ai-card/dashboard`：真实登录成功，`window.__API_BASE_URL__` 为 `http://localhost:3001/api/v1`，AI-card 三个接口均 200，无旧 mock 人名，无 `AI 电子名片数据加载失败`，无 `cards.map` 渲染错误。
