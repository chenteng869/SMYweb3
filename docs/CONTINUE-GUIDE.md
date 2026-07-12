# 🚀 WOPC Samoa — 回来后继续执行指南

> **当前进度**: 25模块代码100%完成 + APK已构建 + 严格模式已启用
> **下一步**: 逐个申请API Key → 填入.env → 验证

---

## ✅ 已完成（不可逆）

- [x] 25个模块后端代码全部完成（0空壳）
- [x] Debug APK (6.38MB) + Release APK (3.9MB) 已构建
- [x] ConfigValidationService 严格模式（缺Key→启动报错）
- [x] .env.production.template (80+配置项模板)
- [x] AI/TTS/SMS/OCR 模块代码改造为真实API调用
- [x] 服务状态检查 API: GET /api/system/service-status

---

## 🔑 第1步：申请 DeepSeek API Key（5分钟）

### 操作步骤：
```
1. 打开浏览器访问: https://platform.deepseek.com/
2. 点击 "Get Started" 或 "登录/注册"
3. 使用手机号注册（支持中国手机号 +86）
4. 登录后点击左侧菜单 "API Keys"
5. 点击 "Create API Key"
6. 复制生成的 Key (格式: sk-xxxxxxxxxxxxxxxx)
```

### 填入配置：
编辑文件: `apps/api/.env`

在文件末尾添加：
```bash
# ==================== AI聊天 (DeepSeek) ====================
DEEPSEEK_API_KEY=sk-你复制的Key粘贴到这里
DEEPSEEK_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-chat
```

### 验证是否生效：
```bash
cd apps/api
# 先确保 .env 中有 DEEPSEEK_API_KEY
npx nest start
# 看到 "✅ 配置验证通过" 后，打开浏览器:
# http://localhost:3001/api/system/service-status
# 找到 "ai" 服务应该显示 configured: true
```

测试AI对话：
```bash
curl -X POST http://localhost:3001/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "你好，请介绍一下WOPC Samoa项目"}'
```

---

## 🔑 第2步：火山引擎 TTS（10分钟）

### 操作步骤：
```
1. 访问: https://console.volcengine.com/speech/service/tts
2. 登录/注册火山引擎账号（手机号即可）
3. 开通 "语音技术" 服务
4. 进入 "语音合成TTS" 控制台
5. 创建应用，获取:
   - AppID
   - Access Key  
   - Secret Key
```

### 填入.env：
```bash
# ==================== TTS语音合成 (火山引擎) ====================
VOLCENGINE_TTS_APP_ID=你的AppID
VOLCENGINE_TTS_ACCESS_KEY=你的AccessKey
VOLCENGINE_TTS_SECRET_KEY=你的SecretKey
```

---

## 🔑 第3步：区块链钱包 BSC（5分钟）

### 操作步骤：
```
1. 安装 MetaMask 浏览器扩展: https://metamask.io/download/
2. 创建新钱包（或导入现有钱包）
3. 切换到 "BSC Testnet" (BNB Smart Chain 测试网)
   - 如果没有这个网络，添加:
     Network Name: BSC Testnet
     RPC URL: https://data-seed-prebsc-1-s1.binance.org:8545/
     Chain ID: 97
     Symbol: tBNB
4. 获取测试币: https://www.binance.com/en/testnet-faucet (输入地址领tBNB)
5. MetaMask → Account Details → Export Private Key (导出私钥)
```

### 填入.env：
```bash
# ==================== 区块链 (BSC测试网) ====================
BLOCKCHAIN_RPC_URL=https://data-seed-prebsc-1-s1.binance.org:8545/
BLOCKCHAIN_CHAIN_ID=97
BLOCKCHAIN_PRIVATE_KEY=你的私钥(0x开头)
```

---

## 🔑 第4步：Redis 缓存（Docker 3分钟）

### Windows安装Redis：
```powershell
# 方式A: 使用 Chocolatey (推荐)
choco install redis-64

# 方式B: 直接下载MSI安装包
# 访问: https://github.com/microsoftarchive/redis/releases
# 下载 Redis-x64-*.msi 并安装

# 方式C: Docker (如果已装Docker)
docker run -d --name redis -p 6379:6379 redis:alpine
```

### 验证Redis运行：
```bash
redis-cli ping
# 应该返回 PONG
```

### 填入.env：
```bash
# ==================== Redis ====================
REDIS_HOST=localhost
REDIS_PORT=6379
```

---

## 🔑 第5步：MinIO 对象存储（Docker 3分钟）

```bash
docker run -d \
  --name minio \
  -p 9000:9000 \
  -p 9001:9001 \
  -e MINIO_ROOT_USER=minioadmin \
  -e MINIO_ROOT_PASSWORD=minioadmin123 \
  minio/minio server /data
```

### 首次使用：
```
1. 打开浏览器: http://localhost:9001
2. 用户名: minioadmin
3. 密码: minioadmin123
4. 创建 Bucket: wopc-media
5. 设置为 Public (用于视频播放)
```

### 填入.env：
```bash
# ==================== MinIO对象存储 ====================
MINIO_ENDPOINT=localhost
MINIO_PORT=9000
MINIO_ACCESS_KEY=minioadmin
MINIO_SECRET_KEY=minioadmin123
MINIO_BUCKET=wopc-media
```

---

## ✅ 完成前5步后的验证清单

所有Key填好后，执行：

```bash
cd d:\3、系统项目开发\trae_projects\SMYweb3.020260527\apps\api

# 1. 启动API服务
npx nest start

# 观察启动日志，应该看到：
# ✅ 配置验证通过 (X/Y 必填项已配置)
# AI 服务初始化完成 | mode=live | providers=deepseek

# 2. 检查服务状态 (浏览器打开)
http://localhost:3001/api/system/service-status

# 期望看到:
{
  "services": {
    "ai": { "configured": true, "provider": "deepseek-chat" },
    "tts": { "configured": true, "provider": "Volcengine TTS" },
    "blockchain": { "configured": true, "provider": "Chain#97" },
    "storage": { "configured": true, "provider": "MinIO" }
  }
}

# 3. 测试核心功能
curl -X POST http://localhost:3001/api/ai/chat \
  -H "Content-Type: application/json" \
  -d '{"message": "hello"}'
# 应该返回真实的DeepSeek AI回复！
```

---

## 📋 后续步骤 (第6-20)

完成上面5个后，按顺序执行：

| # | 模块 | 需要 | 时间 |
|---|------|------|------|
| 6 | Twilio短信 | ⚠️VPN + $15试用金 | 30min |
| 7 | Google OCR | ⚠️VPN + GCP账号 | 30min |
| 8 | Stripe支付 | ⚠️VPN + 信用卡 | 1h |
| 9 | WalletConnect | ⚠️VPN + MetaMask | 15min |
| 10 | Sumsub KYC | ⚠️必须VPN + 企业邮箱 | 1h |
| 11 | Firebase推送 | ⚠️VPN + Gmail | 30min |
| 12 | N8n工作流 | Docker自建 | 1h |
| 13 | VMOS云手机 | 申请API权限 | 30min |
| 14 | 工商API | 选择服务商 | 15min |
| 15 | SRS直播 | 云服务器 | 2h |

详细指南见: [docs/25-MODULES-EXECUTION-GUIDE.md](./25-MODULES-EXECUTION-GUIDE.md)

---

## 🆘 遇到问题？

| 问题 | 解决方案 |
|------|---------|
| `配置验证失败: X个必填项缺失` | 对照 .env.production.template 补全 |
| `DeepSeek API Error: Invalid API Key` | 检查Key是否有空格或换行 |
| Redis连接失败 | 确保 redis-server 正在运行 (`redis-cli ping` 返回PONG) |
| MinIO连接失败 | 确保 Docker容器运行中 (`docker ps`) |
| 端口被占用 | 修改 .env 中的 PORT=3001 为其他端口 |

---

*祝顺利！有问题随时问。*
