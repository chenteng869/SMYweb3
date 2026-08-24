# WOPC 会员管理后台 (member-web) 设计文档

> 日期：2026-06-22
> 状态：待用户最终确认
> 方案：方案 A — 独立应用

---

## 1. 项目概述

### 1.1 背景

WOPC 项目目前有三个前端应用：

| 应用 | 定位 | 端口 | 用户 |
|------|------|------|------|
| **admin-web** | 管理员后台 | 5175 | 平台管理员 |
| **h5-app** | 会员手机端 | 9000 | 普通会员（移动端） |
| **client-web** | 会员PC端 | — | 普通会员（轻量版） |

**缺失环节**：没有一个功能完善的**会员专属管理后台**，让会员在 PC/平板/手机上管理个人数据、企业信息、订单支付和团队。

### 1.2 目标

构建 `apps/member-web` —— 一个**全响应式**的会员管理后台，核心定位：

> **个人数据中心 + 团队管理中心** 二合一

### 1.3 核心需求

- **全设备覆盖**：PC 桌面 / 平板 / 手机 均可使用
- **五大模块 + 经济体系**：个人中心、我的企业、订单与支付、团队管理、**DID数字身份 + DVC/DLC/DVSF 经济体系 + 奖金制度**
- **数据隔离**：每个会员只能看到自己的数据和邀请的下级数据
- **快速交付**：复用 admin-web 技术栈和组件库

---

## 2. 技术选型

### 2.1 技术栈（与 admin-web 保持一致）

| 层 | 技术 | 版本 | 说明 |
|----|------|------|------|
| 框架 | React + TypeScript | 18.x | 与 admin-web 一致 |
| 构建工具 | Vite | 5.x | 快速 HMR |
| UI 组件库 | shadcn/ui | 最新 | 从 admin-web 复制组件源码 |
| 路由 | react-router-dom | v6 | HashRouter（兼容静态部署） |
| 状态管理 | Zustand | 4.x | 轻量级，适合会员端 |
| 样式 | Tailwind CSS | 3.x | 响应式优先 |
| 图表 | ECharts | 5.x | 复用 SafeECharts 封装 |
| HTTP 客户端 | 原生 fetch / 封装 | — | 复用 api-client 模式 |
| i18n | 无（首期中文） | — | 后续可加 |

### 2.2 为什么不选其他方案

| 方案 | 优点 | 缺点 | 结论 |
|------|------|------|------|
| **A: 独立 member-web** | 干净隔离、独立部署、易维护 | 初始搭建需复制基础设施 | **采用** |
| B: admin-web 内嵌视图 | 共享组件 | 权限复杂、admin-web 已臃肿(495行路由) | 否决 |
| C: h5-app 升级响应式 | 有基础页面 | 移动端架构改PC工作量≈重写 | 否决 |

---

## 3. 项目结构

```
apps/member-web/
├── index.html                      # 入口 HTML
├── package.json                    # 依赖配置
├── vite.config.ts                  # Vite 配置（端口 5180）
├── tailwind.config.js              # Tailwind 响应式断点
├── tsconfig.json
├── tsconfig.app.json
├── tsconfig.node.json
├── components.json                 # shadcn/ui 配置
│
├── public/
│   └── favicon.ico
│
└── src/
    ├── main.tsx                    # 应用入口
    ├── App.tsx                     # 路由定义
    ├── index.css                   # 全局样式 + Tailwind
    ├── vite-env.d.ts
    │
    ├── components/
    │   ├── ui/                     # shadcn/ui 组件（从 admin-web 复制）
    │   │   ├── button.tsx
    │   │   ├── card.tsx
    │   │   ├── input.tsx
    │   │   ├── table.tsx
    │   │   ├── dialog.tsx
    │   │   ├── tabs.tsx
    │   │   ├── badge.tsx
    │   │   ├── avatar.tsx
    │   │   ├── select.tsx
    │   │   ├── skeleton.tsx
    │   │   ├── toast/sonner.tsx
    │   │   └── ... (按需引入)
    │   │
    │   ├── MemberLayout.tsx         # 主布局组件（响应式）
    │   ├── AuthGuard.tsx            # 会员 JWT 认证守卫
    │   ├── MobileTabBar.tsx         # 移动端底部导航栏
    │   ├── Sidebar.tsx              # PC端侧边栏
    │   ├── TopBar.tsx               # 顶部导航栏
    │   │
    │   └── shared/                  # 共享业务组件
    │       ├── StatCard.tsx          # 数据统计卡片
    │       ├── DataTable.tsx         # 通用数据表格
    │       ├── StatusBadge.tsx       # 状态标签
    │       ├── EmptyState.tsx        # 空状态占位
    │       ├── PageHeader.tsx        # 页面标题头
    │       └── Skeleton.tsx          # 骨架屏
    │
    ├── pages/
    │   ├── auth/
    │   │   └── Login.tsx            # 会员登录页
    │   │
    │   ├── dashboard/
    │   │   └── Dashboard.tsx        # 首页仪表盘
    │   │
    │   ├── profile/                 # 模块1：个人中心
    │   │   ├── Info.tsx             # 个人信息
    │   │   ├── Kyc.tsx              # KYC认证
    │   │   ├── DlcLevel.tsx         # DLC等级
    │   │   ├── Wallet.tsx           # 钱包(USDT+DVC)
    │   │   └── Security.tsx         # 安全设置
    │   │
    │   ├── enterprise/              # 模块2：我的企业
    │   │   ├── Companies.tsx        # 公司列表
    │   │   ├── CompanyDetail.tsx    # 公司详情
    │   │   ├── Banks.tsx            # 银行账户
    │   │   ├── Documents.tsx        # 文档中心
    │   │   └── Contracts.tsx        # 合同管理
    │   │
    │   ├── did/                     # 模块3：DID数字身份 ⭐
    │   │   ├── DidHome.tsx          # DID总览首页
    │   │   ├── DidIdentity.tsx      # DID身份详情
    │   │   ├── SbtCredentials.tsx   # SBT凭证画廊
    │   │   ├── DidKyc.tsx           # DID专属KYC
    │   │   ├── WalletBind.tsx       # 钱包绑定管理
    │   │   └── DidAuditLog.tsx      # DID操作审计日志
    │   │
    │   ├── economy/                 # 模块4：经济体系 ⭐
    │   │   ├── DvcWallet.tsx        # DVC积分钱包
    │   │   ├── DvcTransactions.tsx  # DVC收支明细
    │   │   ├── DlcLevel.tsx         # DLC等级中心（权益+升级）
    │   │   ├── DlcBenefits.tsx      # DLC等级权益对比
    │   │   ├── DvsfPools.tsx        # DVSF分红池列表
    │   │   ├── DvsfRecords.tsx      # DVSF分红记录
    │   │   └── BonusRules.tsx       # 奖金制度说明页
    │   │
    │   ├── orders/                  # 模块5：订单与支付
    │   │   ├── OrderList.tsx        # 订单列表
    │   │   ├── OrderDetail.tsx      # 订单详情
    │   │   ├── Payments.tsx         # 支付记录
    │   │   └── Invoices.tsx         # 发票管理
    │   │
    │   └── team/                    # 模块6：团队管理 ⭐
    │       ├── TeamDashboard.tsx    # 团队概览
    │       ├── Members.tsx          # 成员列表
    │       ├── Invite.tsx           # 邀请码
    │       ├── Commission.tsx       # 佣金分润
    │       └── Ranking.tsx          # 业绩排行
    │
    ├── lib/
    │   ├── api.ts                   # API 客户端（封装 fetch + token）
    │   ├── api-client.ts            # HTTP 请求封装
    │   ├── constants.ts             # 常量定义
    │   ├── utils.ts                 # 工具函数
    │   └── security.ts              # 安全相关工具
    │
    ├── store/
    │   └── auth.ts                  # Zustand 认证状态
    │
    ├── hooks/
    │   ├── use-auth.ts              # 认证 hook
    │   ├── use-mobile.ts            # 设备检测 hook
    │   └── use-page-title.ts        # 页面标题 hook
    │
    └── types/
        └── index.ts                 # TypeScript 类型定义
```

---

## 4. 响应式布局设计

### 4.1 断点策略

```
手机    < 768px    底部 TabBar 导航 + 全屏内容区
平板    768-1023px 可折叠侧边栏 + 内容区自适应
PC      ≥ 1024px   固定左侧边栏(240px) + 右侧内容区 + 顶部栏
大屏    ≥ 1440px   侧边栏(260px) + 内容区更宽
```

### 4.2 布局结构

**PC 端布局（≥1024px）：**
```
┌─────────────────────────────────────────────┐
│ TopBar (搜索 / 通知 / 头像下拉)              │
├──────────┬──────────────────────────────────┤
│          │                                  │
│ Sidebar  │     Content Area                 │
│ (240px)  │     (动态路由渲染)                │
│          │                                  │
│ ├ 仪表盘  │                                  │
│ ├ 个人中心│                                  │
│ ├ 我的企业│                                  │
│ ├ DID身份 │                                  │
│ ├ 经济体系 │                                  │
│ ├ 订单支付│                                  │
│ └ 团队管理│                                  │
│          │                                  │
└──────────┴──────────────────────────────────┘
```

**移动端布局（<768px）：**
```
┌─────────────────────┐
│ TopBar (标题 + 返回) │
├─────────────────────┤
│                     │
│   Content Area      │
│   (全屏滚动)        │
│                     │
│                     │
├─────────────────────┤
│ 首页 │ 企业 │ 订单 │ 我的 │  ← MobileTabBar
└─────────────────────┘
```

### 4.3 移动端底部 Tab 映射

| Tab | 图标 | 对应路由 | 包含子页面 |
|-----|------|---------|-----------|
| 首页 | Home | `/dashboard` | 仪表盘 |
| 企业 | Building2 | `/enterprise/*` | 公司/银行/文档/合同 |
| 身份 | Fingerprint | `/did/*` + `/economy/*` | DID身份/DVC/DLC/DVSF/奖金 |
| 订单 | Receipt | `/orders/*` | 订单/支付/发票 |
| 我的 | User | `/profile/*` + `/team/*` | 个人中心+团队管理 |

---

## 5. 模块详细设计

### 5.0 首页仪表盘 (`/dashboard`)

登录后的默认首页，聚合展示关键数据。

**页面元素：**

```
┌─────────────────────────────────────────────────────┐
│  👋 早上好，陈腾太初                    [DLC Lv.3]  │
│  上次登录: 2026-06-21 18:30  IP: 192.168.8.xxx     │
├──────────┬──────────┬──────────┬───────────────────┤
│  💰 USDT │  💎 DVC   │  👥       │  📈              │
│  12,580  │  89,320  │  团队     │  本月业绩         │
│  ↑12.3%  │  ↑5.2%   │  156人    │  $45,670  ↑23.1% │
├──────────┴──────────┴──────────┴───────────────────┤
│                                                     │
│  ┌─────────────┐ ┌─────────────┐ ┌─────────────┐  │
│  │ 🏅 DLC等级  │ │ 📊 DVSF分红 │ │ 🔗 DID状态   │  │
│  │ Lv.3 / Lv.4 │ │ 本期预计     │ │ ✅ 已激活    │  │
│  │ 进度 72%    │ │ +$1,250     │ │ did:zsdt:... │  │
│  └─────────────┘ └─────────────┘ └─────────────┘  │
│                                                     │
│  ⚡ 快捷操作                                        │
│  ┌────────┐ ┌────────┐ ┌────────┐ ┌────────┐      │
│  │ 充值USDT│ │ 邀请   │ │ KYC   │ │ 申请DID │       │
│  └────────┘ └────────┘ └────────┘ └────────┘      │
│                                                     │
│  📋 最近动态                                         │
│  ┌──────────────────────────────────────────────┐  │
│  │ 订单 #20260621001 已完成        2小时前       │  │
│  │ 新成员 张三 加入团队           昨天 14:30     │  │
│  │ DLC 等级升级到 Lv.3           2026-06-19     │  │
│  │ DVC 积分 +500 (团队奖励)       2026-06-18     │  │
│  │ DVSF Q2分红已到账 +$1,250      2026-06-15     │  │
│  └──────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────┘
```

**数据来源：**
- USDT/DVC 余额：`GET /api/v1/users/me` → `usdtBalance`, `dvcBalance`
- 团队人数：`GET /api/v1/users/my-team/count`
- DLC 等级/进度：`GET /api/v1/dlc/level?userId=me`
- DVSF 分红预计：`GET /api/v1/dvsf/records?userId=me&status=pending`
- DID 状态：`GET /api/v1/did?userId=me`
- 订单数：`GET /api/v1/orders?userId=me&month=current`
- 业绩：`GET /api/v1/users/team-performance?period=month`
- 最近动态：合并订单事件 + 团队事件 + DVC变动 + DVSF分红 + DID状态变更

---

### 5.1 模块一：个人中心 (`/profile`)

#### 5.1.1 个人信息 (`/profile/info`)

| 字段 | 类型 | 编辑 |
|------|------|------|
| 头像 | 图片上传 | ✅ |
| 姓名 | 文本 | ✅ |
| 手机号 | 文本（脱敏） | ❌ (需走安全设置) |
| 邮箱 | 文本 | ✅ |
| 语言偏好 | 下拉选择(zh-CN/en-US) | ✅ |
| 注册时间 | 只读 | — |
| 最后活跃 | 只读 | — |

**API:** `GET/PUT /api/v1/users/me`

#### 5.1.2 KYC 认证 (`/profile/kyc`)

**状态机：**
```
未认证 → 待审核 → 已通过
              ↘ 已拒绝 → 重新提交
```

**页面内容：**

| 状态 | 展示 |
|------|------|
| 未认证 | 提交KYC表单（姓名/身份证号/正反面照/手持照） |
| 待审核 | 进度提示卡片 + 已提交信息预览 |
| 已通过 | 绿色通过徽章 + 信息摘要（脱敏） |
| 已拒绝 | 红色拒绝标签 + 拒绝原因 + 重新提交按钮 |

**API:** `POST /api/v1/kyc/submit`, `GET /api/v1/users/me` (kycStatus)

#### 5.1.3 DLC 等级 (`/profile/dlc`)

**页面内容：**
- 当前等级大徽章（Lv.1 ~ Lv.5）
- 等级权益对比表
- 升级进度条（当前积分 / 下一级所需积分）
- DLC 交易记录表格（近30天）

**API:** `GET /api/v1/dlc/level`, `GET /api/v1/dlc/transactions?userId=me`

#### 5.1.4 钱包 (`/profile/wallet`)

**页面内容：**

```
┌─────────────────────┬─────────────────────┐
│      USDT 钱包       │      DVC 钱包        │
│                     │                     │
│   ══════════        │   ══════════        │
│   12,580.00         │   89,320.00         │
│                     │                     │
│  [充值]  [提现]      │  [兑换]  [明细]      │
└─────────────────────┴─────────────────────┘

最近收支明细
┌──────┬────────┬──────────┬────────┬──────────┐
│ 时间 │ 类型   │ 金额     │ 余额   │ 备注      │
├──────┼────────┼──────────┼────────┼──────────┤
│ ...  │ 充入   │ +1000    │ 12580  │ 银行转账  │
│ ...  │ 支付   │ -200     │ 12380  │ 订单付款  │
└──────┴────────┴──────────┴────────┴──────────┘
```

**API:** `GET /api/v1/users/me` (余额), `GET /api/v1/payments/transactions?userId=me`

#### 5.1.5 安全设置 (`/profile/security`)

| 功能 | 说明 | API |
|------|------|-----|
| 修改密码 | 旧密码 + 新密码 + 确认密码 | `PUT /api/v1/auth/password` |
| 绑定/换绑手机 | 发送验证码 + 新手机号 | `POST /api/v1/sms/bind-phone` |
| 绑定/换绑邮箱 | 验证码确认 | `POST /api/v1/auth/bind-email` |
| 登录设备 | 当前设备列表 + 强制下线其他设备 | `GET/DELETE /api/v1/auth/sessions` |

---

### 5.2 模块二：我的企业 (`/enterprise`)

#### 5.2.1 公司列表 (`/enterprise/companies`)

- 卡片网格布局（PC 3列 / 平板 2列 / 手机 1列）
- 每张卡片显示：公司名、注册号、状态标签(正常/审核中/异常)、注册日期
- 点击进入公司详情
- 「新建公司」按钮

**API:** `GET /api/v1/companies?userId=me`, `POST /api/v1/companies`

#### 5.2.2 公司详情 (`/enterprise/companies/:id`)

**Tab 页切换：**

| Tab | 内容 |
|-----|------|
| 基本信息 | 公司名称、类型、注册号、成立日期、注册资本、地址 |
| 董事 | 董事列表（姓名、职务、证件号） |
| 股东 | 股东列表（姓名、持股比例、出资额） |
| 银行账户 | 关联银行账户列表 |
| 合规状态 | 合规检查项进度（已完成/待办） |
| 变更日志 | 时间线形式的变更记录 |

**API:** `GET /api/v1/companies/:id`, `PUT /api/v1/companies/:id`

#### 5.2.3 银行账户 (`/enterprise/banks`)

- 表格列表：银行名、账号（脱敏）、币种、默认标记、状态
- 操作：设为默认、编辑、删除
- 添加新账户表单弹窗

**API:** `GET /api/v1/banks?userId=me`, `POST/PUT/DELETE /api/v1/banks/:id`

#### 5.2.4 DID 身份 (`/enterprise/did`)

- DID 列表卡片（DID字符串、类型、创建时间、状态）
- DID 详情：链上信息、关联 SBT 证书画廊
- 申请 DID 入口

**API:** `GET /api/v1/did?userId=me`, `POST /api/v1/did/register`

#### 5.2.5 文档中心 (`/enterprise/documents`)

- 文档列表（分类筛选：合同/证书/报告/其他）
- 文档操作：上传、预览、下载、删除
- 版本历史查看

**API:** `GET /api/v1/documents?userId=me`, `POST /api/v1/documents/upload`

---

### 5.3 模块三：DID 数字身份 (`/did`) ⭐ WOPC 核心基础设施

DID（Decentralized Identifier）是 WOPC 的去中心化身份体系。每个会员可以拥有一个或多个 DID 身份，每个 DID 关联 SBT 凭证、钱包地址和 KYC 记录。

#### 数据模型关系

```
User (会员)
  └── DidIdentity (1:1)          ← 每个会员一个主DID
        ├── WalletAccount (1:N)  ← 绑定的链上钱包
        ├── KycRecord (1:N)      ← DID专属KYC记录
        ├── SbtCredential (1:N)  ← SBT凭证(链上证书)
        ├── PlatformPermission   ← 平台权限
        └── DidAuditLog (1:N)    ← 操作审计日志
```

#### 5.3.1 DID 总览 (`/did`)

DID 模块的首页，展示当前 DID 全貌。

```
┌─────────────────────────────────────────────────────┐
│  🔗 我的 DID 数字身份                                 │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │                                             │   │
│  │   did:zsdt:U202600000001                    │   │
│  │                                             │   │
│  │   状态: ✅ Active (已激活)                   │   │
│  │   方法: zsdt                                │   │
│  │   等级: 🥇 Platinum                          │   │
│  │   创建: 2026-01-15                          │   │
│  │   链上TX: 0x8f3a...2c1b                     │   │
│  │                                             │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────┐  │
│  │ KYC状态  │ │ AML状态  │ │ 风险等级  │ │凭证数│  │
│  │ ✅已通过  │ │ ✅已通过  │ │ 🟢 Low   │ │ 5个  │  │
│  └──────────┘ └──────────┘ └──────────┘ └──────┘  │
│                                                     │
│  绑定钱包                                          │
│  ┌──────────────────────────────────────────────┐  │
│  │ 🔵 ETH: 0x7a3b...9f2c  [主钱包]  Metamask   │  │
│  │ 🟡 BSC: 0x4c8d...1e5f  [支付]    OKX         │  │
│  │ [+ 绑定新钱包]                               │  │
│  └──────────────────────────────────────────────┘  │
│                                                     │
│  快捷入口: [SBT凭证] [KYC记录] [审计日志] [权限]     │
└─────────────────────────────────────────────────────┘
```

**API:** `GET /api/v1/did?userId=me`, `GET /api/v1/wallets?userId=me`, `GET /api/v1/did/:id/credentials`

#### 5.3.2 DID 详情 (`/did/:id`)

完整展示单个 DID 的所有信息，Tab 页切换：

| Tab | 内容 |
|-----|------|
| 基本信息 | DID字符串、方法、状态流转时间线、memberLevel、风险等级 |
| 链上信息 | credentialHash、chainTxHash、激活/冻结/注销时间戳 |
| KYC 记录 | 历次KYC提交记录（provider、状态、审核人、结果） |
| AML 状态 | 反洗钱检查状态、风险评分、筛查结果 |

**DID 状态机：**
```
pending → created → kyc_pending → verified → active
                                    ↘ rejected → 重试
                                              ↓
active → restricted → frozen → revoked → deactivated
```

**API:** `GET /api/v1/did/:id`, `GET /api/v1/did/:id/kyc-records`, `GET /api/v1/did/:id/aml-status`

#### 5.3.3 SBT 凭证画廊 (`/did/:id/sbt`)

SBT（Soulbound Token）是链上不可转移的身份凭证，是 WOPC 信任体系的载体。

```
┌─────────────────────────────────────────────────────┐
│  🎖️ 我的 SBT 凭证画廊                               │
│                                                     │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐            │
│  │ 🆔 KYC   │ │ 👑 VIP   │ │ 🏢 商户  │            │
│  │ 已验证   │ │ Platinum │ │ 已认证   │            │
│  │ Gold Lv  │ │          │ │          │            │
│  │ 2026-01  │ │ 2026-03  │ │ 2026-04  │            │
│  │ [查看]   │ │ [查看]   │ │ [查看]   │            │
│  └──────────┘ └──────────┘ └──────────┘            │
│                                                     │
│  ┌──────────┐ ┌──────────┐                         │
│  │ 📋 MEMBER│ │ 🎓 TRAIN │                         │
│  │ Standard │ │ 完成     │                         │
│  │ 2026-01  │ │ 2026-05  │                         │
│  │ [查看]   │ │ [查看]   │                         │
│  └──────────┘ └──────────┘                         │
│                                                     │
│  [+ 申请新凭证]                                      │
└─────────────────────────────────────────────────────┘
```

**每张 SBT 卡片详情：**
| 字段 | 说明 |
|------|------|
| 凭证类型 | KYC_VERIFIED / VIP / MERCHANT / MEMBER / TRAINING |
| 凭证等级 | standard / gold / platinum / diamond |
| 链上信息 | contractAddress、tokenId、txHash |
| 签发者 | issuer（如 "太初国链认证中心"） |
| 元数据 | metadataUri（IPFS链接） |
| 状态 | active / revoked / expired |

**API:** `GET /api/v1/sbt?userId=me&didId=:id`, `GET /api/v1/sbt/:id`

#### 5.3.4 DID 钱包绑定 (`/did/:id/wallets`)

管理 DID 关联的链上钱包地址。

| 字段 | 说明 |
|------|------|
| 钱包地址 | 完整地址（可复制） |
| 链 ID | 1=ETH, 56=BSC, ... |
| 钱包类型 | metamask / okx / binance ... |
| 角色 | primary / backup / payment / exchange / ecommerce / gaming |
| 是否主钱包 | isPrimary 标记 |
| 风险状态 | normal / suspicious / blocked |
| 最后登录 | lastLoginAt |

操作：设为主钱包、解绑（需二次确认）、修改角色

**API:** `GET /api/v1/wallets?didId=:id`, `POST /api/v1/wallets/bind`, `DELETE /api/v1/wallets/:id`

#### 5.3.5 DID 操作审计 (`/did/:id/audit-log`)

展示该 DID 的所有关键操作记录（只读）：

```
┌──────┬────────────────────┬──────────┬────────┬──────────┐
│ 时间 │ 操作               │ 操作者    │ IP     │ 结果      │
├──────┼────────────────────┼──────────┼────────┼──────────┤
│ ...  │ DID 创建           │ System   │ ...    │ ✅ 成功  │
│ ...  │ 钱包绑定 0x7a3b..  │ 用户本人  │ ...    │ ✅ 成功  │
│ ...  │ KYC 提交(Sumsub)   │ 用户本人  │ ...    │ ⏳ 待审  │
│ ...  │ KYC 通过           │ Admin    │ ...    │ ✅ 成功  │
│ ...  │ SBT签发 VIP-Gold   │ System   │ ...    │ ✅ 成功  │
│ ...  │ 风险升级 Medium→High│ System   │ ...    │ ⚠️ 警告  │
└──────┴────────────────────┴──────────┴────────┴──────────┘
```

**API:** `GET /api/v1/did/:id/audit-logs`

---

### 5.4 模块四：经济体系 (`/economy`) ⭐ DVC + DLC + DVSF

WOPC 的三维经济模型是平台的核心激励机制：

```
┌─────────────────────────────────────────────────────┐
│              WOPC 经济体系全景                        │
│                                                     │
│   DVC (积分) ──→ DLC (等级) ──→ DVSF (分红)       │
│   平台内部积分    会员权益等级    全球收益共享        │
│   赚取/消费      决定佣金比例    按等级加权分配       │
│                                                     │
│   ┌─────────┐   ┌─────────┐   ┌─────────┐         │
│   │  💎 DVC  │ → │  🏅 DLC  │ → │  📊 DVSF │         │
│   │  积分    │   │  等级    │   │  分红池  │         │
│   └─────────┘   └─────────┘   └─────────┘         │
│        ↑              ↑             ↑              │
│   邀请奖励        团队业绩       平台利润再分配      │
│   任务奖励        消费累积       持有DVC越多分越多   │
│   佣金结算        等级提升                         │
│                                                     │
└─────────────────────────────────────────────────────┘
```

#### 5.4.1 DVC 积分钱包 (`/economy/dvc`)

DVC 是 WOPC 平台内部流通的价值积分单位。

**页面内容：**

```
┌─────────────────────────────────────────────────────┐
│  💎 DVC 积分钱包                                     │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────────────────┬───────────────────────────┐│
│  │                     │                           ││
│  │   ══════════════    │   当前持有量              ││
│  │   89,320.00 DVC    │                           ││
│  │                     │   ≈ $893.20 USDT         ││
│  │                     │   (汇率 1 DVC = 0.01 USD) ││
│  │                     │                           ││
│  │  [充值DVC] [兑换USDT]│                           ││
│  └─────────────────────┴───────────────────────────┘│
│                                                     │
│  本月收支概览                                       │
│  ┌──────────┬──────────┬──────────┬──────────┐     │
│  │ ➕ 收入   │ ➖ 支出   │ 🔄 兑换   │ 📊 净增   │     │
│  │ +2,500   │ -800     │ -500     │ +1,200   │     │
│  └──────────┴──────────┴──────────┴──────────┘     │
│                                                     │
│  收支明细                                           │
│  ┌──────┬────────┬────────┬────────┬──────────────┐│
│  │ 时间 │ 类型   │ 金额   │ 余额   │ 来源/去向    ││
│  ├──────┼────────┼────────┼────────┼──────────────┤│
│  │ ...  │ earn   │ +500   │ 89320  │ 邀请奖励    ││
│  │ ...  │ reward  │ +200   │ 88820  │ 每日签到    ││
│  │ ...  │ spend   │ -100   │ 88720  │ 订单抵扣    ││
│  │ ...  │ convert │ -500   │ 88220  │ 兑换USDT   ││
│  │ ...  │ earn   │ +1000  │ 89220  │ 团队佣金    ││
│  └──────┴────────┴────────┴────────┴──────────────┘│
│                                                     │
│  [加载更多]                                         │
└─────────────────────────────────────────────────────┘
```

**DVC 交易类型说明：**

| type | 含义 | 场景 |
|------|------|------|
| `earn` | 获得积分 | 邀请奖励、任务完成、签到 |
| `spend` | 消费积分 | 订单支付抵扣、服务购买 |
| `reward` | 系统奖励 | 活动奖励、补偿发放 |
| `convert` | 兑换转换 | DVC↔USDT兑换、DVC→DLC升级 |

**数据模型 (Prisma)：**
```prisma
model DvcTransaction {
  id          Int       @id
  userId      User
  type        String    // earn/spend/reward/convert
  amount      Float
  balance     Float     // 交易后余额快照
  description String
  relatedType String?    // order/reward/staking
  relatedId   Int?
  status      String    @default("completed")
}
```

**API:** `GET /api/v1/users/me` (dvcBalance), `GET /api/v1/dvc/transactions?userId=me&type=&page=`

#### 5.4.2 DLC 等级中心 (`/economy/dlc`)

DLC（Decentralized Level Credential）是基于 DVC 持有量和团队业绩的会员等级体系。等级决定**佣金比例**和**DVSF分红权重**。

**等级定义表：**

| Level | 名称 | 所需 DVC | 佣金比率 | 分红权重 | 颜色 | 主要权益 |
|-------|------|----------|---------|---------|------|---------|
| Lv.1 | Bronze | 0 ~ 10,000 | 5% | 1x | 🟤 | 基础功能 |
| Lv.2 | Silver | 10,001 ~ 50,000 | 10% | 2x | ⚪ | +邀请码定制 |
| Lv.3 | **Gold** | 50,001 ~ 200,000 | **15%** | **5x** | 🟡 | +团队报表 +优先客服 |
| Lv.4 | Platinum | 200,001 ~ 1,000,000 | 20% | 10x | 🟣 | +API接口 +专属顾问 |
| Lv.5 | Diamond | > 1,000,000 | **25%** | **20x** | 🔴 | +董事会投票权 +分红池管理 |

**页面内容：**

```
┌─────────────────────────────────────────────────────┐
│  🏅 DLC 等级中心                                     │
├─────────────────────────────────────────────────────┤
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │                                             │   │
│  │        ★★★★☆  Lv.3  GOLD                   │   │
│  │                                             │   │
│  │   当前 DVC: 89,320 / 下一级需: 200,001      │   │
│  │                                             │   │
│  │   ████████████████░░░░░░  72%               │   │
│  │   还差 110,681 DVC 升级到 Platinum          │   │
│  │                                             │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  当前等级权益                                       │
│  ├─ ✅ 佣金比例: 15%                               │
│  ├─ ✅ DVSF分红权重: 5x                             │
│  ├─ ✅ 团队数据报表                                  │
│  ├─ ✅ 优先客服通道                                  │
│  ├─ ❌ API接口访问 (需Lv.4)                          │
│  └─ ❌ 董事会投票权 (需Lv.5)                         │
│                                                     │
│  [查看全部等级权益对比]  [等级历史]                    │
└─────────────────────────────────────────────────────┘
```

**数据模型 (Prisma)：**
```prisma
model DlcLevel {
  level          Int       // 1~5
  name           String    // Bronze/Silver/Gold/Platinum/Diamond
  color          String    // 主题色
  minDvc         Float     // 最低DVC要求
  maxDvc         Float     // 最高DVC上限
  benefits       String    // JSON: 权益列表
  commissionRate Float     // 佣金百分比
}
```

**API:** `GET /api/v1/dlc/levels` (全部等级定义), `GET /api/v1/dlc/my-level?userId=me` (当前等级+进度)

#### 5.4.3 DLC 权益对比 (`/economy/dlc/benefits`)

全等级权益对比表格，帮助会员了解升级价值：

| 权益 | Bronze | Silver | Gold | Platinum | Diamond |
|------|--------|--------|------|----------|---------|
| 基础功能 | ✅ | ✅ | ✅ | ✅ | ✅ |
| 邀请码自定义 | ❌ | ✅ | ✅ | ✅ | ✅ |
| 团队报表 | ❌ | ❌ | ✅ | ✅ | ✅ |
| 优先客服 | ❌ | ❌ | ✅ | ✅ | ✅ |
| API 接口 | ❌ | ❌ | ❌ | ✅ | ✅ |
| 专属顾问 | ❌ | ❌ | ❌ | ✅ | ✅ |
| 董事会投票 | ❌ | ❌ | ❌ | ❌ | ✅ |
| 分红池管理 | ❌ | ❌ | ❌ | ❌ | ✅ |
| **佣金比例** | **5%** | **10%** | **15%** | **20%** | **25%** |
| **分红权重** | **1x** | **2x** | **5x** | **10x** | **20x** |

#### 5.4.4 DVSF 分红池 (`/economy/dvsf`)

DVSF（Decentralized Value Sharing Fund）是平台的全球收益共享基金。平台利润按周期注入分红池，按会员的 **DLC等级权重 × DVC持有量** 加权分配。

**页面内容：**

```
┌─────────────────────────────────────────────────────┐
│  📊 DVSF 分红中心                                    │
├─────────────────────────────────────────────────────┤
│                                                     │
│  当前活跃分红池                                      │
│  ┌─────────────────────────────────────────────┐   │
│  │  🏆 2026年Q2 分红池                          │   │
│  │                                             │   │
│  │  总额: $500,000                              │   │
│  │  已分配: $380,000 (76%)                      │   │
│  │  剩余: $120,000                              │   │
│  │  状态: 🟢 分配中                              │   │
│  │  预计发放: 2026-07-01                        │   │
│  │                                             │   │
│  │  ████████████████████░░░░  76%              │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  我的预期分红                                       │
│  ┌──────────────────┬───────────────────────────┐  │
│  │  预计本期可得      │  $1,864.00               │  │
│  │  计算方式          │  89,320 DVC × 5x(Gold)   │  │
│  │                   │  ÷ 全网总权重 × 剩余池    │  │
│  └──────────────────┴───────────────────────────┘  │
│                                                     │
│  历史分红记录                                       │
│  ┌────────┬──────────┬────────┬────────┬──────────┐│
│  │ 周期    │ 金额     │ 状态    │ TX哈希  │ 发放日期 ││
│  ├────────┼──────────┼────────┼────────┼──────────┤│
│  │ 2026Q1 │ +$1,250  │ ✅已到账│ 0x3a2..│ 04-01   ││
│  │ 2025Q4 │ +$980    │ ✅已到账│ 0x7c1..│ 01-01   ││
│  │ 2025Q3 │ +$720    │ ✅已到账│ 0x9d4..│ 10-01   ││
│  └────────┴──────────┴────────┴────────┴──────────┘│
└─────────────────────────────────────────────────────┘
```

**DVSF 分红公式：**
```
个人分红 = (我的DVC × 我的DLC权重) / 全网总(DVC×权重) × 当期分红池余额
```

**数据模型 (Prisma)：**
```prisma
model DvsfPool {        // 分红池
  name         String    // "2026Q2"
  totalAmount  String    // 总额
  distributed  String    // 已分配
  period       String    // "2026Q2"
  status       String    // active/closed
}

model DvsfRecord {      // 个人分红记录
  poolId       DvsfPool
  userId       Int
  level        Int       // 分红时的DLC等级
  amount       Float
  txHash       String?   // 链上转账TX
  status       String    // pending/distributed/failed
}
```

**API:** `GET /api/v1/dvsf/pools` (活跃池列表), `GET /api/v1/dvsf/records?userId=me` (我的分红记录), `GET /api/v1/dvsf/my-estimate?userId=me` (预计分红)

#### 5.4.5 奖金制度 (`/economy/bonus`) ⭐

WOPC 的奖金制度是与 DLC 等级深度绑定的多层次激励体系。这是 member-web 最核心的差异化和留存工具。

##### 奖金体系总览

```
┌─────────────────────────────────────────────────────────┐
│                  WOPC 奖金制度                            │
│                                                         │
│   Layer 1: 直接推荐奖 (推荐新人注册/付费)                 │
│   Layer 2: 团队管理奖 (下级的业绩分成)                    │
│   Layer 3: 等级达成奖 (自身DLC升级奖励)                   │
│   Layer 4: DVSF 分红 (全球利润共享)                       │
│   Layer 5: 特殊激励 (季度/年度 Top 排行奖励)              │
│                                                         │
└─────────────────────────────────────────────────────────┘
```

##### 5.4.5.1 直接推荐奖

| 被推荐人行为 | Bronze | Silver | Gold | Platinum | Diamond |
|-------------|--------|--------|------|----------|---------|
| 注册完成 | 50 DVC | 100 DVC | 200 DVC | 500 DVC | 1,000 DVC |
| 完成KYC | +50 DVC | +100 DVC | +200 DVC | +500 DVC | +1,000 DVC |
| 首单支付(金额的) | 1% | 2% | **3%** | 4% | **5%** |

##### 5.4.5.2 团队管理奖（佣金）

这是持续收入的核心来源。基于**直接下级的业绩**按 DLC 等级提取佣金：

| DLC等级 | 佣金比例 | 适用范围 |
|---------|---------|---------|
| Bronze (Lv.1) | 5% | 直接下级 |
| Silver (Lv.2) | 10% | 直接下级 + L2间接(2%) |
| Gold (Lv.3) | **15%** | 直接下级 + L2(3%) + L3(1%) |
| Platinum (Lv.4) | 20% | 直接下级 + L2(5%) + L3(2%) + L4(1%) |
| Diamond (Lv.5) | **25%** | 全层级深度分成 |

**示例（Gold Lv.3 推荐）：**
```
我推荐了 A，A 推荐了 a1,a2；A 又推荐了 B

A (直接下级) 付款 $1000 → 我得 $150 (15%)
a1 (L2间接)  付款 $200  → 我得 $6   (3%)
a2 (L2间接)  付款 $300  → 我得 $9   (3%)
B (L2间接)   付款 $500  → 我得 $15  (3%)

本月团队佣金总计 = $180
```

##### 5.4.5.3 等级达成奖

每次 DLC 等级升级时，一次性获得 DVC 奖励：

| 目标等级 | 奖励 DVC | 额外奖励 |
|---------|----------|---------|
| Lv.1 → Lv.2 (Silver) | +5,000 DVC | — |
| Lv.2 → Lv.3 (Gold) | +20,000 DVC | 专属「Gold」电子名片模板 |
| Lv.3 → Lv.4 (Platinum) | +50,000 DVC | API接口权限 + 专属顾问 |
| Lv.4 → Lv.5 (Diamond) | +200,000 DVC | 董事会投票权 + 分红池管理权 |

##### 5.4.5.4 特殊激励

| 激励类型 | 周期 | 条件 | 奖励 |
|---------|------|------|------|
| 月度团队Top 10 | 月度 | 团队业绩排名前10 | $100~$1,000 + 额外DVC |
| 季度增长之星 | 季度 | 团队增长率最快前5 | 免费DLC升1级(临时) |
| 年度卓越领袖 | 年度 | 年度团队业绩Top 3 | 现金奖励 + Diamond体验卡 |
| 连续打卡奖 | 每月 | 每日登录30天 | +500 DVC |

##### 奖金制度页面UI

```
┌─────────────────────────────────────────────────────┐
│  💰 WOPC 奖金制度                                    │
├─────────────────────────────────────────────────────┤
│                                                     │
│  我的当前等级: 🥇 Gold Lv.3                          │
│  佣金比例: 15% | 分红权重: 5x                        │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │ Tab: [推荐奖] [团队佣金] [升级奖] [特殊激励] │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  === 团队佣金（当前选中Tab）===                     │
│                                                     │
│  你的佣金结构 (Gold Lv.3):                          │
│  ┌─────────────┬──────────┬──────────────────┐     │
│  │ 层级        │ 比例     │ 说明              │     │
│  ├─────────────┼──────────┼──────────────────┤     │
│  │ 直接下级(L1)│ 15%      │ 你推荐的会员       │     │
│  │ L2间接      │ 3%       │ 下级推荐的会员     │     │
│  │ L3间接      │ 1%       │ 第三层             │     │
│  └─────────────┴──────────┴──────────────────┘     │
│                                                     │
│  本月佣金统计:                                     │
│  ┌──────────┬──────────┬──────────┐                │
│  │ 可提现    │ 待结算    │ 累计已得  │                │
│  │ $3,450   │ $1,230   │ $28,600  │                │
│  └──────────┴──────────┴──────────┘                │
│                                                     │
│  [查看佣金明细] [提现] [升级到 Platinum 查看更高比例] │
└─────────────────────────────────────────────────────┘
```

**API:** `GET /api/v1/economy/bonus/rules` (奖金规则), `GET /api/v1/economy/bonus/my-rates?userId=me` (我的佣金比例)

---

### 5.5 模块五：订单与支付 (`/orders`)

#### 5.5.1 订单列表 (`/orders/list`)

**筛选条件：**
- 状态 Tabs：全部 / 待付款 / 处理中 / 已完成 / 已取消 / 售后中
- 时间范围选择器
- 搜索框（订单号/商品名）

**表格列：**
| 列 | 说明 |
|---|------|
| 订单号 | 可点击跳转详情 |
| 商品/服务名称 | — |
| 金额 | USDT/CNY |
| 状态 | 彩色 Badge |
| 支付方式 | USDT-TRC20 / 银行转账 / ... |
| 创建时间 | 格式化日期 |
| 操作 | 查看 / 取消 / 售后 |

**API:** `GET /api/v1/orders?userId=me&status=&page=&limit=`

#### 5.5.2 订单详情 (`/orders/:id`)

- 订单状态时间线（创建→付款→确认→完成）
- 商品/服务信息
- 支付记录（渠道、金额、交易号、时间）
- 收货/服务信息（如适用）
- 售后入口（申请退款/退货）

**API:** `GET /api/v1/orders/:id`

#### 5.5.3 支付记录 (`/orders/payments`)

- 全部支付流水（不仅限于订单支付）
- 筛选：渠道 / 类型(收入/支出) / 时间范围
- 搜索：交易号/订单号

**API:** `GET /api/v1/payments/transactions?userId=me&type=&channel=&page=`

#### 5.5.4 发票管理 (`/orders/invoices`)

- 发票列表（发票号、订单关联、金额、状态、开票日期）
- 申请开票表单（抬头、税号、金额、邮箱）
- 下载 PDF 发票

**API:** `GET /api/v1/orders/invoices?userId=me`, `POST /api/v1/orders/invoices/request`

---

### 5.6 模块六：团队管理 (`/team`) ⭐ 核心差异化

这是 member-web 最具价值的模块，是 admin-web 和 h5-app 都没有的功能。

#### 5.6.1 团队概览 (`/team/dashboard`)

```
┌─────────────────────────────────────────────────────┐
│  📊 我的团队                                          │
├──────────┬──────────┬──────────┬───────────────────┐
│  👥 总人数  │  🆕 本月新增│  📏 层级深度│  💰 团队总业绩    │
│  156人    │  +8人     │  5层      │  $234,560       │
├──────────┴──────────┴──────────┴───────────────────┤
│                                                     │
│  团队层级树形图（只展开前3层，点击加载更多）             │
│                                                     │
│       我 (Lv.3)                                     │
│      ┌─┬─┬─┐                                        │
│      A B C  (直接下级: 3人)                          │
│     /|\                                              │
│    a b c d e f (间接下级: 6人)                       │
│                                                     │
├─────────────────────────────────────────────────────┤
│  📈 团队业绩趋势图（近6个月折线图）                     │
└─────────────────────────────────────────────────────┘
```

**API:**
- `GET /api/v1/users/my-team/stats` (总人数/新增/层级)
- `GET /api/v1/users/my-team/tree?depth=3` (层级树)
- `GET /api/v1/users/team-performance?period=6m` (业绩趋势)

#### 5.6.2 成员列表 (`/team/members`)

**筛选：**
- 层级：全部 / 直接下级 / 间接下级
- DLC 等级筛选
- 状态：活跃 / 不活跃 / 已封禁
- 搜索：姓名/手机号

**表格列：**
| 列 | 说明 |
|---|------|
| 头像+姓名 | — |
| 手机号 | 脱敏 |
| DLC 等级 | 徽章 |
| 层级关系 | "直接下级" / "L2" / "L3" |
| 加入时间 | — |
| 业绩(本月) | 金额 |
| 状态 | Active/Banned |

**API:** `GET /api/v1/users/my-team/members?level=&status=&search=&page=&limit=`

#### 5.6.3 邀请码 (`/team/invite`)

```
┌─────────────────────────────────────────────────────┐
│  🔗 我的专属邀请                                       │
│                                                     │
│  ┌─────────────────────────────────────────────┐   │
│  │                                             │   │
│  │    WOPC-2026-CTTC-8866                     │   │
│  │                                             │   │
│  │    [一键复制]  [分享]                        │   │
│  │                                             │   │
│  └─────────────────────────────────────────────┘   │
│                                                     │
│  邀请链接: https://wopc.io/register?code=WOPC-...   │
│                                                     │
│  ┌─────┐                                           │
│  │ QR  │  ← 二维码（手机扫码注册）                    │
│  │ Code│                                           │
│  └─────┘                                           │
│                                                     │
├─────────────────────────────────────────────────────┤
│  📊 邀请统计                                          │
│  总邀请: 156人  |  本月新增: 8人  |  注册转化率: 67%  │
└─────────────────────────────────────────────────────┘
```

**API:** `GET /api/v1/users/me` (inviteCode), `GET /api/v1/users/invite-stats`

#### 5.6.4 佣金/分润 (`/team/commission`)

```
┌──────────────────┬──────────────────┐
│  💰 可提现佣金     │  📋 已结算佣金     │
│                  │                  │
│   $3,450.00      │   $12,800.00     │
│   [立即提现]      │                  │
├──────────────────┼──────────────────┤
│  ⏳ 待结算佣金     │                  │
│                  │                  │
│   $1,230.00      │                  │
│   (预计月底到账)  │                  │
└──────────────────┴──────────────────┘

佣金明细
┌──────┬────────┬────────┬────────┬──────────┐
│ 来源  │ 会员    │ 金额   │ 状态   │ 时间      │
├──────┼────────┼────────┼────────┼──────────┤
│ 分销  │ 张三   │ +$50   │ 已结算 │ 06-20    │
│ 分润  │ 李四   │ +$120  │ 待结算 │ 06-18    │
└──────┴────────┴────────┴────────┴──────────┘
```

**API:** `GET /api/v1/users/commission/summary`, `GET /api/v1/users/commission/list?page=`, `POST /api/v1/users/commission/withdraw`

#### 5.6.5 业绩排行 (`/team/ranking`)

- Top 10 / Top 50 切换
- 周期切换：日 / 周 / 月 / 季
- 排行榜表格：排名、头像+姓名、DLC等级、业绩额、环比变化

**API:** `GET /api/v1/users/team-ranking?top=10&period=month`

---

## 6. API 对接清单

### 6.1 可直接复用的现有 API

| 模块 | 接口路径 | 方法 | 用途 |
|------|---------|------|------|
| 认证 | `/api/v1/auth/login` | POST | 会员登录 |
| 认证 | `/api/v1/auth/refresh` | POST | 刷新 Token |
| 用户 | `/api/v1/users/me` | GET | 获取当前会员信息 |
| 用户 | `/api/v1/users/me` | PUT | 更新个人信息 |
| 用户 | `/api/v1/auth/password` | PUT | 修改密码 |
| KYC | `/api/v1/kyc/submit` | POST | 提交 KYC |
| KYC | `/api/v1/users/me` | GET | 含 kycStatus |
| DLC | `/api/v1/dlc/level` | GET | DLC 等级信息 |
| DLC | `/api/v1/dlc/transactions` | GET | DLC 交易记录 |
| 公司 | `/api/v1/companies?userId=me` | GET | 我的公司列表 |
| 公司 | `/api/v1/companies` | POST | 创建公司 |
| 公司 | `/api/v1/companies/:id` | GET/PUT | 公司详情/编辑 |
| 银行 | `/api/v1/banks?userId=me` | GET | 我的银行账户 |
| 银行 | `/api/v1/banks` | POST/PUT/DELETE | CRUD |
| DID | `/api/v1/did?userId=me` | GET | 我的 DID 列表 |
| DID | `/api/v1/did/register` | POST | 注册 DID |
| 文档 | `/api/v1/documents?userId=me` | GET | 我的文档 |
| 文档 | `/api/v1/documents/upload` | POST | 上传文档 |
| 订单 | `/api/v1/orders?userId=me` | GET | 我的订单 |
| 订单 | `/api/v1/orders/:id` | GET | 订单详情 |
| 支付 | `/api/v1/payments/transactions?userId=me` | GET | 支付流水 |
| 短信 | `/api/v1/sms/send-code` | POST | 发验证码 |
| 会话 | `/api/v1/auth/sessions` | GET/DELETE | 登录设备管理 |
| **DID 模块** | | | |
| DID列表 | `/api/v1/did?userId=me` | GET | 我的DID身份列表 |
| DID详情 | `/api/v1/did/:id` | GET | DID完整信息 |
| 注册DID | `/api/v1/did/register` | POST | 申请新DID |
| SBT凭证 | `/api/v1/sbt?userId=me` | GET | 我的SBT凭证列表 |
| SBT凭证详情 | `/api/v1/sbt/:id` | GET | 单个凭证详情 |
| 钱包绑定 | `/api/v1/wallets?didId=:id` | GET/POST/DELETE | 钱包CRUD |
| DID审计日志 | `/api/v1/did/:id/audit-logs` | GET | 操作记录 |
| DID KYC记录 | `/api/v1/did/:id/kyc-records` | GET | KYC历史 |
| **DVC 积分** | | | |
| DVC余额 | `GET /api/v1/users/me` (dvcBalance字段) | GET | 当前DVC余额 |
| DVC交易记录 | `/api/v1/dvc/transactions?userId=me` | GET | 收支明细 |
| **DLC 等级** | | | |
| DLC等级定义 | `/api/v1/dlc/levels` | GET | 全部等级表 |
| 我的DLC等级 | `/api/v1/dlc/my-level?userId=me` | GET | 当前等级+进度 |
| **DVSF 分红** | | | |
| DVSF分红池 | `/api/v1/dvsf/pools` | GET | 活跃池列表 |
| DVSF分红记录 | `/api/v1/dvsf/records?userId=me` | GET | 我的分红历史 |
| DVSF预计分红 | `/api/v1/dvsf/my-estimate?userId=me` | GET | 本期预计可得 |
| **奖金制度** | | | |
| 奖金规则 | `/api/v1/economy/bonus/rules` | GET | 全套奖金规则 |
| 我的佣金比例 | `/api/v1/economy/bonus/my-rates?userId=me` | GET | 当前等级对应比例 |

### 6.2 可能需要新增的 API（团队模块）

| 接口路径 | 方法 | 说明 | 优先级 |
|---------|------|------|--------|
| `/api/v1/users/my-team/stats` | GET | 团队统计数据 | P0 |
| `/api/v1/users/my-team/tree` | GET | 团队层级树 | P0 |
| `/api/v1/users/my-team/members` | GET | 团队成员列表(分页) | P0 |
| `/api/v1/users/invite-stats` | GET | 邀请统计数据 | P1 |
| `/api/v1/users/commission/summary` | GET | 佣金汇总 | P1 |
| `/api/v1/users/commission/list` | GET | 佣金明细 | P1 |
| `/api/v1/users/commission/withdraw` | POST | 佣金提现 | P1 |
| `/api/v1/users/team-ranking` | GET | 团队业绩排行 | P2 |
| `/api/v1/users/team-performance` | GET | 团队业绩趋势 | P2 |
| `/api/v1/orders/invoices` | GET | 发票列表 | P1 |
| `/api/v1/orders/invoices/request` | POST | 申请开票 | P1 |

> **注**: 以上接口是否已存在需要对照 NestJS 后端实际代码确认。如果部分已有类似接口（如在 users 模块或 dashboard 模块），则无需新建。

---

## 7. 认证与权限

### 7.1 认证流程

```
┌──────────┐     POST /api/v1/auth/login      ┌──────────┐
│  登录页   │ ──────────────────────────────→ │  后端     │
│ (phone+  │ ←──────────────────────────────  │ NestJS   │
│ password) │  { accessToken, user }           │          │
└─────┬─────┘                                 └──────────┘
      │
      ▼
┌──────────┐     存储 token 到 localStorage    ┌──────────┐
│ AuthStore │ ──────────────────────────────→ │ 浏览器    │
│ (Zustand) │                                 │ Storage  │
└──────────┘                                 └──────────┘
      │
      ▼ 后续请求自动携带
┌──────────┐  Header: Authorization: Bearer xxx │
│ API请求   │ ──────────────────────────────→   │
└──────────┘                                   │
```

### 7.2 数据隔离原则

| 角色 | 数据范围 |
|------|---------|
| AdminUser (admin-web) | 所有用户的所有数据 |
| User (member-web) | 自己的数据 + invitedBy=self 的下级数据 |

后端实现：
```typescript
// 所有会员查询接口自动附加 userId 过滤
@CurrentUser() user: User
// WHERE userId = user.id  （个人数据）
// OR invitedBy = user.id  （团队数据）
```

### 7.3 AuthGuard 设计

```typescript
// member-web 的 AuthGuard（区别于 admin-web）
export default function MemberAuthGuard({ children }) {
  const token = localStorage.getItem('member_token');
  const { user, isAuthenticated } = useAuthStore();

  if (!token || !isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
```

---

## 8. 开发计划（分期）

### Phase 1: 基础骨架 + 个人中心 (MVP)

**目标：** 会员能登录、看到个人信息、钱包余额、KYC 状态

- [ ] 项目初始化（Vite + React + TypeScript + Tailwind + shadcn/ui）
- [ ] 响应式布局框架（MemberLayout + Sidebar + MobileTabBar + TopBar）
- [ ] 会员登录页（手机号+密码）
- [ ] AuthGuard + Auth Store（Zustand）
- [ ] API Client 封装
- [ ] 仪表盘首页（4个数据卡 + 最近动态）
- [ ] 个人信息页（查看/编辑）
- [ ] 钱包页（余额 + 收支明细）
- [ ] KYC 认证页（状态展示 + 提交表单）
- [ ] 安全设置页（改密/设备管理）

### Phase 2: 企业 + 订单 (P1)

**目标：** 能管理公司和查看订单**

- [ ] 公司列表 + 公司详情（多Tab）
- [ ] 银行账户管理
- [ ] 文档中心（上传/查看）
- [ ] 合同管理
- [ ] 订单列表（筛选/搜索/分页）
- [ ] 订单详情
- [ ] 支付记录
- [ ] 发票管理

### Phase 3: DID + 经济体系 (P1⭐)

**目标：** WOPC 核心差异化功能上线

- [ ] **DID 数字身份**
  - [ ] DID 总览页（状态/钱包/KYC/AML 一目了然）
  - [ ] DID 详情（基本信息/链上信息/KYC记录/AML状态 Tab切换）
  - [ ] SBT 凭证画廊（卡片展示+详情查看）
  - [ ] 钱包绑定管理（绑定/解绑/设主钱包）
  - [ ] DID 审计日志（只读时间线）
- [ ] **DVC 积分钱包**
  - [ ] DVC 余额大卡 + USDT汇率换算
  - [ ] 月度收支概览（收入/支出/兑换/净增）
  - [ ] DVC 交易明细表格（类型筛选/分页）
- [ ] **DLC 等级中心**
  - [ ] 当前等级展示 + 升级进度条
  - [ ] 等级权益清单（当前等级可享权益勾选列表）
  - [ ] 全等级权益对比表（5级横向对比）
  - [ ] 等级历史记录
- [ ] **DVSF 分红中心**
  - [ ] 活跃分红池展示（总额/已分配/进度条）
  - [ ] 个人预期分红计算器
  - [ ] 历史分红记录表
- [ ] **奖金制度说明页**
  - [ ] 5层奖金体系总览图
  - [ ] 推荐奖规则表（按等级）
  - [ ] 团队佣金结构（按层级深度）
  - [ ] 等级达成奖励表
  - [ ] 特殊激励活动列表
  - [ ] 我的佣金比例实时展示

### Phase 4: 团队管理 (P1⭐)

**目标：** 核心差异化功能上线

- [ ] 团队概览（统计卡 + 层级树 + 业绩图表）
- [ ] 成员列表（筛选/搜索/分页）
- [ ] 邀请码（展示 + 复制 + 二维码 + 统计）
- [ ] 佣金管理（汇总 + 明细 + 提现）
- [ ] 业绩排行榜

### Phase 5: 打磨优化 (P2)

- [ ] 国际化(i18n)支持（中/英）
- [ ] 暗色模式
- [ ] 消息通知系统
- [ ] 性能优化（虚拟滚动/懒加载）
- [ ] PWA 支持（可添加到主屏幕）

---

## 9. 部署方案

### 9.1 开发环境

| 服务 | 端口 | 启动命令 |
|------|------|---------|
| member-web (Vite Dev) | **5180** | `cd apps/member-web && npm run dev` |
| NestJS API | 8080 | 已运行 |

### 9.2 生产环境

```bash
# 构建
cd apps/member-web && npm run build

# 部署选项：
# A. 静态文件服务（nginx/caddy）
# B. Node.js 静态服务（serve）
# C. Docker 容器化
```

### 9.3 环境变量

```env
# apps/member-web/.env.development
VITE_API_BASE_URL=http://localhost:8080/api/v1
VITE_APP_TITLE=WOPC 会员中心

# apps/member-web/.env.production
VITE_API_BASE_URL=https://api.wopc.io/api/v1
VITE_APP_TITLE=WOPC 会员中心
```

---

## 10. 风险与注意事项

| 风险 | 影响 | 应对措施 |
|------|------|---------|
| 团队相关 API 可能不存在 | Phase 3 无法开发 | 先对接现有 API，Phase 3 前补齐后端接口 |
| shadcn/ui 组件需逐个复制 | 初期搭建耗时 | 只引入需要的组件（约15-20个），不必全部复制 |
| 响应式适配工作量大 | 延长开发周期 | 采用 Mobile First 策略，先保证移动端体验再增强 PC |
| 会员 JWT Token 与 Admin Token 格式可能不同 | 认证不通 | 确认后端 auth 模块的 login 接口返回格式 |

---

*文档结束。下一步：用户确认后转入实施计划（writing-plans）。*
