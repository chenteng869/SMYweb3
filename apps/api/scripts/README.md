# Swagger 质量门禁脚本

`scripts/swagger-lint.js` 是一款自研的 OpenAPI 质量检查工具，用于在 CI / 本地提交前确保 API 文档完整、规范。

## 检查规则

| 级别       | 类别                     | 含义                                                                    |
| ---------- | ------------------------ | ----------------------------------------------------------------------- |
| ❌ error   | `schema.empty`           | Schema 没有任何字段（除白名单外）                                       |
| ❌ error   | `field.no-type`          | 字段缺少 `type` 或 `$ref`                                               |
| ❌ error   | `field.no-description`   | 字段缺少 `description`                                                  |
| ⚠️ warning | `field.no-example`       | 必填字段缺少 `example`                                                  |
| ⚠️ warning | `field.no-range`         | 数字字段缺 `minimum` / `maximum`                                        |
| ⚠️ warning | `field.no-length`        | 字符串字段缺 `minLength` / `maxLength` / `pattern` / `enum`             |
| ⚠️ warning | `op.no-summary`          | 操作缺 `summary` 或 `description`（需在 controller 加 `@ApiOperation`） |
| ⚠️ warning | `op.no-tags`             | 操作缺 `tags`                                                           |
| ⚠️ warning | `op.no-success-response` | 操作缺 2xx 响应声明                                                     |
| ⚠️ warning | `op.redundant-security`  | 公开端点却声明了 `security`                                             |

## 用法

```bash
# 拉取并检查（默认连 http://localhost:3001/api/docs-json）
npm run swagger:lint

# 严格模式（warning 也会导致非零退出码）
npm run swagger:lint:strict

# 导出到文件后离线检查
npm run swagger:export

# 直接调用并指定来源
node scripts/swagger-lint.js --file ./openapi.json
node scripts/swagger-lint.js --url http://staging.api.com/api/docs-json

# JSON 格式输出（用于 CI 解析）
node scripts/swagger-lint.js --json
```

## 退出码

| Code | 含义                                    |
| ---- | --------------------------------------- |
| `0`  | 通过                                    |
| `1`  | 有 error 级问题                         |
| `2`  | 拉取/解析 spec 失败                     |
| `3`  | 有 warning 级问题（仅 `--strict` 模式） |

## 白名单

在 `swagger-lint.js` 顶部维护：

```js
// 故意保持空的 Schema（设计层面决定）
const EMPTY_SCHEMA_WHITELIST = new Set(['Object', 'WebhookCallbackDto']);

// 公开端点路径模式（无需 security 声明）
const PUBLIC_PATH_PATTERNS = [
  /^\/api\/v1\/auth\/(login|register|wallet-login|refresh|sms\/send|email\/verify)/,
  /^\/api\/v1\/health\//,
  /^\/api\/v1\/public\//,
  /^\/api\/webhooks\//,
  ...
];
```

新增故意保持空 Schema 的 DTO 时，请同步加入 `EMPTY_SCHEMA_WHITELIST`。

## CI 集成示例（GitHub Actions）

```yaml
- name: Swagger Quality Gate
  run: |
    npm run start:dev &
    sleep 30
    npm run swagger:lint:strict
```

## 适用项目

- 防止新增 DTO 时漏掉 `@ApiProperty` 装饰器
- 防止新增 controller 端点时漏掉 `@ApiOperation` 摘要
- 防止生产事故级字段（如金额、钱包地址）缺少范围/格式约束

## 已部署的 CI 工作流

仓库根目录 `.github/workflows/swagger-lint.yml` 是一份完整的 GitHub Actions 工作流：

- **触发条件**：PR / push 修改 `apps/api/src/**` 或本工作流文件
- **服务依赖**：PostgreSQL 15 + Redis 7 (GitHub Actions service containers)
- **环境变量**：`MOCK_MODE=true`（避开真实第三方密钥）
- **失败策略**：strict 模式 → 阻断 PR 合并
- **构件产物**：`swagger-lint-report` (14 天保留)
- **PR 评论**：自动追加 lint 摘要（增量更新，避免刷屏）

工作流中可调关键参数：

| 参数                             | 当前值         | 调整建议                                  |
| -------------------------------- | -------------- | ----------------------------------------- |
| `API_PORT`                       | 3001           | 与 API 默认端口一致                       |
| `services.postgres`              | postgres:15    | 与生产环境一致                            |
| `services.redis`                 | redis:7-alpine | 与生产环境一致                            |
| `concurrency.cancel-in-progress` | true           | 同一分支新 push 取消旧任务                |
| `MOCK_MODE`                      | 'true'         | 严格生产级 CI 应改为 'false' 并配 secrets |
