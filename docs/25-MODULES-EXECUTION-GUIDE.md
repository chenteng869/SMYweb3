# ============================================================
#   WOPC Samoa — 25模块真实对接执行清单
#   全球可访问版 · 逐项执行指南
# ============================================================

> **核心原则**: 所有服务商必须支持**全球注册/API调用**
> 中国大陆用户部分需科学上网，已标注 ⚠️

---

## 📊 总览

```
┌─────────────────────────────────────────────────────┐
│  必须申请外部Key的模块:  20个                        │
│  纯本地/数据库即可:       5个 (Prisma/DLC/DVSF/订单/签名) │
│                                                     │
│  免费可立即使用:          8个                         │
│  需要信用卡/企业资质:     7个                         │
│  需要自建服务器:          3个                         │
│  需科学上网(⚠️):          5个                         │
└─────────────────────────────────────────────────────┘
```

---

## 🔴 P0 — 立即执行（免费/低成本，5分钟内搞定）

### #1 AI聊天 — DeepSeek ⭐推荐首选

| 项目 | 详情 |
|------|------|
| **服务商** | DeepSeek (中国AI公司，全球可用) |
| **注册地址** | https://platform.deepseek.com/ |
| **费用** | 免费！新用户送 $5-18 余额（约100万token） |
| **⚠️ 科学上网** | 不需要！国内直连 |
| **申请步骤** | ① 手机号注册 → ② 进入API Keys → ③ Create API Key → ④ 复制Key |
| **填入.env** | `DEEPSEEK_API_KEY=sk-xxxxxxxx` |
| **代码状态** | ✅ 已改造完毕，有超时+重试+日志 |

---

### #2 TTS语音合成 — 火山引擎

| 项目 | 详情 |
|------|------|
| **服务商** | 字节跳动火山引擎 (国际版: Volcengine) |
| **注册地址** | https://console.volcengine.com/speech/service/tts |
| **费用** | 每月2万字符免费；超出 ¥0.02/万字符 |
| **⚠️ 科学上网** | 不需要！国内直连 |
| **申请步骤** | ① 火山引擎账号(支持手机号) → ② 开通语音技术 → ③ 创建应用获取AppID/AccessKey/SecretKey |
| **填入.env** | `VOLCENGINE_TTS_APP_ID=xxx` + `VOLCENGINE_TTS_ACCESS_KEY=xxx` + `VOLCENGINE_TTS_SECRET_KEY=xxx` |
| **代码状态** | ✅ 已改造完毕，含缓存+并发控制 |

---

### #3 短信验证码 — 阿里云SMS ⚠️ 需企业资质备选

| 项目 | 详情 |
|------|------|
| **主选方案** | **Twilio** (美国云通信，全球可达) |
| **注册地址** | https://www.twilio.com/try-twilio |
| **费用** | $0.079/条短信到中国手机号；试用送$15 |
| **⚠️ 科学上网** | 需要 (twilio.com) |
| **申请步骤** | ① 邮箱注册 → ② 手机验证 → ③ Dashboard → Account SID + Auth Token |
| **填入.env** | `TWILIO_ACCOUNT_SID=xxx` + `TWILIO_AUTH_TOKEN=xxx` + `TWILIO_PHONE_NUMBER=+1xxxxxxxxxx` |
| **备选方案(国内)** | 阿里云短信 (需企业实名认证，¥0.045/条) |
| **代码状态** | ⚠️ 当前是阿里云SDK，需增加Twilio适配器 |

---

### #4 OCR文字识别 — 百度OCR / Google Vision

| 项目 | 详情 |
|------|------|
| **推荐方案** | **Google Cloud Vision API** (全球可用) |
| **注册地址** | https://console.cloud.google.com/apis/library/vision.googleapis.com |
| **费用** | 每月1000次免费；超出 $1.5/1000次 |
| **⚠️ 科学上网** | 需要 (Google Cloud) |
| **申请步骤** | ① Gmail登录 → ② 创建项目 → ③ 启用Vision API → ④ 创建Service Account JSON密钥 |
| **填入.env** | `GOOGLE_CLOUD_PROJECT_ID=xxx` + `GOOGLE_CREDENTIALS_JSON=path/to/key.json` |
| **国内备选** | 百度OCR (ai.baidu.com，需实名认证，每月500次免费) |
| **代码状态** | ✅ 百度OCR已完全重写为真实API调用 |

---

### #5 区块链DID/SBT — BSC/Polygon公链

| 项目 | 详情 |
|------|------|
| **服务商** | 无需第三方！直接连公链RPC |
| **RPC节点** | BSC: https://bsc-dataseed.binance.org/ 或 Polygon: https://polygon-rpc.com/ |
| **费用** | 仅Gas费 (~$0.01-0.05/笔交易) |
| **⚠️ 科学上网** | 不需要！公链节点全球可达 |
| **申请步骤** | ① MetaMask创建钱包 → ② 获取测试网BNB/MATIC(水龙头) → ③ 导出私钥 |
| **填入.env** | `BLOCKCHAIN_RPC_URL=https://bsc-dataseed.binance.org/` + `BLOCKCHAIN_CHAIN_ID=56` + `BLOCKCHAIN_PRIVATE_KEY=0x...` |
| **合约部署** | DID Registry + SBT Contract 需要先部署到链上 |
| **代码状态** | ✅ RPC调用逻辑已有，待配置真实私钥和合约地址 |

---

## 🟡 P1 — 需要信用卡或企业资质（1-3天）

### #6 支付网关 — Stripe ⭐推荐

| 项目 | 详情 |
|------|------|
| **服务商** | Stripe (美国支付巨头，支持全球200+国家) |
| **注册地址** | https://dashboard.stripe.com/register |
| **费用** | 2.9% + $0.30/笔交易费；无月费 |
| **⚠️ 科学上网** | 需要 |
| **申请步骤** | ① 邮箱注册 → ② 填写商家信息 → ③ 绑定银行账户/Payout → ④ 获取Secret Key |
| **填入.env** | `STRIPE_SECRET_KEY=sk_live_xxx` + `STRIPE_WEBHOOK_SECRET=whsec_xxx` |
| **支持的支付方式** | Visa/Mastercard/ApplePay/GooglePay/支付宝/微信(通过Stripe) |
| **代码状态** | ✅ Stripe适配器已存在 |

**其他通道（按需开通）:**

| 通道 | 注册地址 | 费用 | ⚠️ VPN |
|------|---------|------|--------|
| PayPal | https://developer.paypal.com/dashboard/applications | 2.9%+$0.30 | 需要 |
| 支付宝国际 | https://global.alipay.com | 0~3% | 不需要 |
| USDT-TRC20 | 直接用钱包地址 | 仅Gas费 | 不需要 |

---

### #7 KYC/AML审核 — Sumsub ⚠️ 必须科学上网

| 项目 | 详情 |
|------|------|
| **服务商** | Sumsub (爱沙尼亚KYC平台，金融级合规) |
| **注册地址** | https://sumsub.com/ |
| **费用** | 按次收费 ($1-5/次)；有免费试用额度 |
| **⚠️ 科学上网** | **必须** (sumsub.com被墙) |
| **申请步骤** | ① 邮箱注册 → ② 创建App → ③ 获取API Key + Secret → ④ 配置回调URL |
| **填入.env** | `SUMSUB_API_KEY=xxx` + `SUMSUB_SECRET_KEY=xxx` + `SUMSUB_LEVEL_NAME=basic-kyc-level` |
| **替代方案** | Onfido (英国, onfido.com) / Jumio (奥地利, jumio.com) |
| **代码状态** | ✅ Sumsub客户端已有，待配置真实Key |

---

### #8 N8N工作流 — 自建开源

| 项目 | 详情 |
|------|------|
| **服务商** | N8n.io (德国开源自动化平台) |
| **注册地址** | https://n8n.io/cloud (云版) 或 Docker自建 |
| **费用** | 云版免费额度1000次/月；自建完全免费 |
| **⚠️ 科学上网** | 不需要(Docker自建) / 需要(云版) |
| **申请步骤(Docker)** | ① 服务器安装Docker → ② `docker run -d -p 5678:5678 n8nio/n8n` → ③ 浏览器访问设置管理员账号 → ④ Settings > API 复制Key |
| **填入.env** | `N8N_SERVER_URL=http://your-server:5678` + `N8N_API_KEY=n8n_api_xxx` |
| **代码状态** | ✅ 完整实现：executeWorkflow/getExecutionStatus/Webhook/6套预置模板 |

---

### #9 VMOS云手机

| 项目 | 详情 |
|------|------|
| **服务商** | VMOS云手机开放平台 (https://open.vmos.cn/) |
| **费用** | 按小时计费 (~¥0.5-2/小时/台) |
| **⚠️ 科学上网** | 不需要 |
| **申请步骤** | ① 注册VMOS开发者账号 → ② 申请API权限 → ③ 获取API Key + Secret |
| **替代方案** | 雷电云机 / 多开助手 / 自建Android模拟器集群 |
| **代码状态** | ✅ 14个设备操作API全部实现 |

---

### #10 Firebase消息推送

| 项目 | 详情 |
|------|------|
| **服务商** | Google Firebase Cloud Messaging |
| **注册地址** | https://console.firebase.google.com/ |
| **费用** | 免费无限量！无限制 |
| **⚠️ 科学上网** | 需要 (Firebase Console) |
| **申请步骤** | ① Gmail登录 → ② 创建项目 → ③ 添加Android应用(com.smyweb3.app) → ④ 下载google-services.json → ⑤ 服务账号生成私钥JSON |
| **填入.env** | `FIREBASE_PROJECT_ID=wopc-samoa-xxx` + `FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."` |
| **代码状态** | ✅ WebSocket Gateway已有，待集成FCM SDK |

---

### #11 WalletConnect钱包连接

| 项目 | 详情 |
|------|------|
| **服务商** | WalletConnect Cloud (瑞士Web3协议) |
| **注册地址** | https://cloud.walletconnect.com/ |
| **费用** | 免费基础版 (100MAU/月) |
| **⚠️ 科学上网** | 需要 |
| **申请步骤** | ① MetaMask/GitHub登录 → ② Create Project → ③ 获取Project ID |
| **填入.env** | `WALLETCONNECT_PROJECT_ID=xxxxx` |
| **代码状态** | ✅ 前端wallets.service.ts已有bindWallet/setPrimaryWallet |

---

## 🟢 P2 — 可延后或自建（不影响核心流程）

### #12 企业工商注册 — 第三方数据API

| 方案 | 地址 | 费用 | 说明 |
|------|------|------|------|
| **Apipiu (推荐)** | https://www.apipiu.com/ | ¥0.1-0.5/次 | 国内聚合API，无需VPN |
| **Tianyancha Pro** | https://pro.tianyancha.com/ | ¥299/月起 | 数据最全 |
| **OpenCorporates** | https://opencorporates.com/ | 免费 | 全球企业数据库(英文) |

---

### #13 直播推流 — SRS服务器

| 方案 | 说明 |
|------|------|
| **自建SRS** | https://ossrs.net/ (国产开源流媒体服务器) |
| **部署方式** | Docker一键部署: `docker run -p 1935:1935 -p 1985:1985 -p 8080:8080 ossrs/srs:4` |
| **费用** | 服务器带宽费用(~¥50-200/月) |
| **⚠️ 科学上网** | 不需要 |
| **填入.env** | `LIVESTREAM_RTMP_URL=rtmp://your-server/live` + `LIVESTREAM_HLS_URL=https://your-domain/hls` |

---

### #14 MinIO对象存储 (视频上传)

| 方案 | 说明 |
|------|------|
| **自建MinIO** | https://min.io/download (开源对象存储) |
| **部署方式** | Docker: `docker run -p 9000:9000 -p 9001:9001 minio/minio server /data` |
| **费用** | 仅硬盘空间成本 |
| **云备选** | AWS S3 / 阿里云OSS / Cloudflare R2 (R2免存储费) |
| **填入.env** | `MINIO_ENDPOINT=your-server` + `MINIO_ACCESS_KEY=minioadmin` + `MINIO_SECRET_KEY=minioadmin` |

---

### #15 AI数字人驱动

| 方案 | 说明 |
|------|------|
| **HeyGen API** | https://www.heygen.com/ (美国数字人平台) |
| **D-ID** | https://www.d-id.com/ (以色列) |
| **硅基智能** | https://jiqizhixin.com/ (国内) |
| **本地方案** | 使用内置TTS(Wav2Lip) + 视频合成，无需外部API |
| **建议** | 先用本地TTS驱动，后续接入HeyGen API |

---

### #16 Redis (缓存/会话)

| 方案 | 说明 |
|------|------|
| **本地安装** | Windows: 下载msi安装包 https://redis.io/download |
| **Docker** | `docker run -d -p 6379:6379 redis:alpine` |
| **云Redis** | 阿里云Redis / Upstash (免费128MB) |
| **填入.env** | `REDIS_HOST=localhost` + `REDIS_PORT=6379` |

---

## 📋 执行顺序建议

```
第1天 (今天就能做完):
┌── [1] DeepSeek AI        → 5分钟，免费，国内直连
├── [2] 火山引擎TTS         → 10分钟，免费额度，国内直连  
├── [5] BSC/Polygon钱包     → 5分钟，只需MetaMask
├── [16] Redis              → 10分钟，Docker一键装
└── [14] MinIO              → 15分钟，Docker一键装

第2天:
├── [3] Twilio SMS          → 30分钟，需VPN，$15试用金
├── [4] Google Vision OCR   → 30分钟，需VPN，1000次免费
├── [6] Stripe 支付         → 1小时，需VPN+信用卡
└── [11] WalletConnect      → 15分钟，需VPN

第3天:
├── [7] Sumsub KYC          → 1小时，必须VPN，需企业邮箱
├── [10] Firebase 推送       → 30分钟，需VPN，免费无限
├── [8] N8n 工作流           → 1小时，Docker自建
└── [9] VMOS 云手机          → 30分钟，申请API权限

第4天 (可选/延后):
├── [12] 工商注册API         → 按需选择服务商
├── [13] SRS 直播服务器      → 需要云服务器
├── [15] AI数字人            → 先用本地TTS方案
└── [17-25] 其他模块         → 大部分已在本地可运行
```

---

## ✅ 执行检查清单 (每完成一个打勾)

### 第1批 — 今天做 (5个)
- [ ] **#1 AI聊天**: 注册DeepSeek → 获取API Key → 填入.env → 测试 `POST /api/ai/chat`
- [ ] **#2 TTS语音**: 注册火山引擎 → 开通TTS → 获取AppID+Key → 测试 `POST /api/tts/synthesize`
- [ ] **#5 区块链**: 安装MetaMask → 切换到BSC测试网 → 获取测试币 → 填入私钥 → 测试 `POST /api/did/register`
- [ ] **#16 Redis**: Docker运行Redis → 填入连接信息 → 重启API → 测试短信验证码存储
- [ ] **#14 MinIO**: Docker运行MinIO → 创建bucket → 填入连接信息 → 测试视频上传

### 第2批 — 明天做 (4个)
- [ ] **#3 短信(Twilio)**: 注册→获取Account SID→购买测试号码→测试发送
- [ ] **#4 OCR(Google)**: 创建GCP项目→启用Vision API→下载密钥→测试身份证识别
- [ ] **#6 支付(Stripe)**: 注册→填写商家信息→获取Secret Key→测试创建PaymentIntent
- [ ] **#11 钱包连接**: 注册WalletConnect Cloud→创建Project→前端集成测试

### 第3批 — 后天做 (4个)
- [ ] **#7 KYC(Sumsub)**: 注册→创建App→配置审核级别→测试KYC流程
- [ ] **#10 Firebase**: 创建项目→添加Android App→下载服务账号密钥→测试推送
- [ ] **#8 N8n**: Docker部署→导入预置Workflow模板→测试执行
- [ ] **#9 VMOS**: 注册开发者→申请API Key→测试设备列表查询

### 第4批 — 按需做 (5个)
- [ ] **#12 工商注册**: 选择API提供商→申请Key→测试企业查询
- [ ] **#13 直播SRS**: 租云服务器→部署SRS→配置推流地址
- [ ] **#15 数字人**: 选择方案(本地/HeyGen)→接入API
- [ ] **#17-25 剩余模块**: 根据业务优先级逐个配置

---

## 🔧 快速验证命令

每个Key配好后，用以下命令验证：

```bash
# 1. 检查所有服务配置状态 (新增功能!)
curl http://localhost:3001/api/system/service-status \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"

# 2. 测试AI聊天
curl -X POST http://localhost:3001/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "你好", "model": "deepseek-chat"}'

# 3. 测试TTS
curl -X POST http://localhost:3001/api/tts/synthesize \
  -H "Content-Type: application/json" \
  -d '{"text": "你好世界", "voiceId": "zh_female_shuangkuaisisi_moon_bigtts"}'

# 4. 测试OCR
curl -X POST http://localhost:3001/api/ocr/idcard \
  -H "Content-Type: application/json" \
  -d '{"imageUrl": "https://example.com/idcard.jpg"}'
```

---

*文档版本: v1.0 | 最后更新: 2026-06-19*
*对应代码: .env.production.template (80+配置项)*
