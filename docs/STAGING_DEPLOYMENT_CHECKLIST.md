# WOPC Staging Deployment Checklist

> 每次部署到 Staging 前必须逐项确认

## Pre-Deployment

- [ ] **代码编译**: `nest build` exit code 0
- [ ] **单元测试**: `jest --config jest-unit.json` 通过率 >= 95%
- [ ] **Prisma 验证**: `prisma validate` 通过
- [ ] **Prisma 生成**: `prisma generate` 成功
- [ ] **无硬编码密钥**: `gitleaks detect` 无发现
- [ ] **依赖审计**: `pnpm audit` 无 CRITICAL/HIGH
- [ ] **前端构建**: Admin Web + H5 App build 成功
- [ ] **环境变量**: `.env.staging` 已配置且不含真实生产密钥

## Deployment

- [ ] **备份数据库**: `./deploy/staging-deploy.sh backup`
- [ ] **拉取最新镜像**: `docker compose pull` (如使用远程镜像)
- [ ] **重新构建**: `docker compose build --no-cache`
- [ ] **启动服务**: `docker compose up -d`
- [ ] **等待健康检查**: 所有服务 healthy
- [ ] **运行 Smoke Test**: 全部 6 项通过

## Post-Deployment Verification

### API 层
- [ ] `GET /api/health/live` → 200 {"status":"ok"}
- [ ] `GET /api/health/ready` → 200 (DB+Redis 可达)
- [ ] `GET /api/docs` → Swagger UI 可访问 (仅 staging)
- [ ] `POST /api/v1/auth/login` (空body) → 400/422
- [ ] `GET /api/v1/users/me` (无 token) → 401
- [ ] `GET /metrics` → OpenMetrics 格式

### 安全层
- [ ] `X-Powered-By` 头已隐藏
- [ ] CORS 仅允许配置的 origin
- [ ] 未认证请求返回 401（非 500）
- [ ] Rate Limit 生效（快速重复请求触发 429）

### 数据层
- [ ] Prisma 迁移成功执行
- [ ] 新增索引生效 (`@@index`)
- [ ] Float 字段已迁移为 String
- [ ] 连接池正常工作

### 前端层
- [ ] Admin Web 可访问 (端口 3002)
- [ ] H5 App 可访问 (端口 5275 或 Nginx)
- [ ] 路由守卫生效（未登录跳转 login）
- [ ] PWA Manifest 可访问 `/manifest.json`
- [ ] Service Worker 注册成功
- [ ] 离线页面可访问 `/offline.html`

### 监控
- [ ] 结构化 JSON 日志正常输出
- [ ] Request ID 在每个响应中存在
- [ ] 错误脱敏正常（phone/email 已遮蔽）

## Rollback Plan

如果 Staging 部署失败：
1. `./deploy/staging-deploy.sh stop` — 停止所有服务
2. `./deploy/staging-deploy.sh rollback` — 回滚到上一版本
3. 从备份恢复数据库：`cp deploy/backups/staging/<timestamp>/dev.db apps/api/prisma/`
4. 重新启动并验证

## Sign-off

| 角色 | 姓名 | 时间 | 签署 |
|------|------|------|------|
| 开发者 | | | ✅ |
| 审核者 | | | ✅ |