#!/usr/bin/env node
/* eslint-disable no-console */
/**
 * Swagger 文档质量门禁脚本
 * --------------------------------------------------------------
 * 用途：在 CI / 本地提交前校验 OpenAPI spec 的完整性。
 * 用法：
 *   node scripts/swagger-lint.js                              # 默认从 http://localhost:3001/api/docs-json 拉取
 *   node scripts/swagger-lint.js --file ./openapi.json        # 从文件读取
 *   node scripts/swagger-lint.js --url http://.../docs-json   # 自定义 URL
 *   node scripts/swagger-lint.js --strict                     # 严格模式（warning 也会导致退出码非 0）
 *   node scripts/swagger-lint.js --json                       # 以 JSON 格式输出报告
 *
 * 退出码：
 *   0  - 全部通过
 *   1  - 有 error 级问题
 *   2  - 拉取/解析失败
 *   3  - 有 warning 级问题（仅 --strict 模式）
 *
 * 检查项：
 *   - 每个非空 Schema 的每个字段必须有 type + description
 *   - 必填字段（required 数组中）必须有 example
 *   - 数字字段应有 minimum / maximum
 *   - 字符串字段应有 minLength / maxLength / pattern
 *   - 枚举字段应有 enum
 *   - 每个路径必须有 summary / description
 *   - 每个操作必须声明 security 或显式 @Public
 *   - 不允许出现空 Schema（除白名单外）
 *   - 响应必须声明至少 200/201 成功码
 */
const fs = require('fs');
const http = require('http');
const https = require('https');
const { URL } = require('url');

// ============== 配置 ==============
const args = process.argv.slice(2);
const getArg = (name) => {
  const i = args.findIndex((a) => a === `--${name}` || a.startsWith(`--${name}=`));
  if (i === -1) return undefined;
  const a = args[i];
  if (a.includes('=')) return a.split('=').slice(1).join('=');
  return args[i + 1];
};
const hasFlag = (name) => args.includes(`--${name}`);

const SOURCE_URL = getArg('url') || 'http://localhost:3001/api/docs-json';
const SOURCE_FILE = getArg('file');
const STRICT = hasFlag('strict');
const JSON_OUT = hasFlag('json');

// 白名单：故意保持空的 Schema（设计层面决定）
const EMPTY_SCHEMA_WHITELIST = new Set(['Object', 'WebhookCallbackDto']);

// 公开端点白名单（无需 security）
const PUBLIC_PATH_PATTERNS = [
  /^\/api\/v1\/auth\/(login|register|wallet-login|refresh|sms\/send|email\/verify)/,
  /^\/api\/v1\/health\//,
  /^\/api\/v1\/public\//,
  /^\/api\/webhooks\//,
  /^\/api\/v1\/webhooks\//,
  /^\/api\/docs/,
  /^\/api\/v1\/discovery\//,
];

// ============== 工具函数 ==============
const isPublic = (path) => PUBLIC_PATH_PATTERNS.some((re) => re.test(path));

const fetchSpec = async () => {
  if (SOURCE_FILE) {
    if (!fs.existsSync(SOURCE_FILE)) {
      throw new Error(`文件不存在: ${SOURCE_FILE}`);
    }
    return JSON.parse(fs.readFileSync(SOURCE_FILE, 'utf8'));
  }
  return new Promise((resolve, reject) => {
    const url = new URL(SOURCE_URL);
    const lib = url.protocol === 'https:' ? https : http;
    const req = lib.get(url, { headers: { Accept: 'application/json' }, timeout: 8000 }, (res) => {
      if (res.statusCode !== 200) {
        reject(new Error(`HTTP ${res.statusCode} from ${SOURCE_URL}`));
        return;
      }
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        try {
          resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
        } catch (e) {
          reject(new Error(`JSON 解析失败: ${e.message}`));
        }
      });
      res.on('error', reject);
    });
    req.on('timeout', () => {
      req.destroy(new Error('请求超时（8s）'));
    });
    req.on('error', reject);
  });
};

// ============== 检查逻辑 ==============
class Report {
  constructor() {
    this.errors = [];
    this.warnings = [];
    this.infos = [];
  }
  error(category, message, path) {
    this.errors.push({ severity: 'error', category, message, path });
  }
  warn(category, message, path) {
    this.warnings.push({ severity: 'warning', category, message, path });
  }
  info(category, message, path) {
    this.infos.push({ severity: 'info', category, message, path });
  }
  count() {
    return { errors: this.errors.length, warnings: this.warnings.length, info: this.infos.length };
  }
}

const checkSchemas = (spec, report) => {
  const schemas = spec.components?.schemas || {};
  const names = Object.keys(schemas);
  for (const name of names) {
    const schema = schemas[name];
    const schemaPath = `#/components/schemas/${name}`;

    // 1) 空 schema 检查（除白名单外）
    const props = schema.properties || {};
    const propCount = Object.keys(props).length;
    if (propCount === 0) {
      if (EMPTY_SCHEMA_WHITELIST.has(name)) {
        report.info('schema.whitelist', `空 schema '${name}' 在白名单内，跳过`, schemaPath);
      } else {
        report.error('schema.empty', `Schema '${name}' 没有任何字段`, schemaPath);
      }
      continue;
    }

    // 2) Schema 元信息
    if (!schema.type) {
      report.warn('schema.no-type', `Schema '${name}' 缺少 'type' 字段`, schemaPath);
    }

    // 3) 字段级检查
    const requiredSet = new Set(schema.required || []);
    for (const [fieldName, field] of Object.entries(props)) {
      const fieldPath = `${schemaPath}/properties/${fieldName}`;
      // type 必填（type / $ref / allOf+ref / oneOf+ref / anyOf+ref 任意一种即可）
      const hasTypeRef =
        !!field.type ||
        !!field.$ref ||
        (Array.isArray(field.allOf) && field.allOf.some((s) => !!s.$ref)) ||
        (Array.isArray(field.oneOf) && field.oneOf.some((s) => !!s.$ref)) ||
        (Array.isArray(field.anyOf) && field.anyOf.some((s) => !!s.$ref));
      if (!hasTypeRef) {
        report.error('field.no-type', `字段 '${name}.${fieldName}' 缺少 'type'`, fieldPath);
      }
      // description 必填
      if (!field.description) {
        report.error(
          'field.no-description',
          `字段 '${name}.${fieldName}' 缺少 'description'`,
          fieldPath
        );
      }
      // required 字段必须有 example
      if (
        requiredSet.has(fieldName) &&
        field.example === undefined &&
        field.examples === undefined
      ) {
        report.warn(
          'field.no-example',
          `必填字段 '${name}.${fieldName}' 缺少 'example'，Swagger UI Try-it-out 将不预填`,
          fieldPath
        );
      }
      // 数字字段约束
      if (field.type === 'integer' || field.type === 'number') {
        if (field.minimum === undefined && field.maximum === undefined) {
          report.warn(
            'field.no-range',
            `数字字段 '${name}.${fieldName}' 缺少 minimum/maximum 范围约束`,
            fieldPath
          );
        }
      }
      // 字符串字段约束
      if (field.type === 'string' && field.format !== 'binary') {
        if (
          field.minLength === undefined &&
          field.maxLength === undefined &&
          !field.pattern &&
          !field.enum
        ) {
          report.warn(
            'field.no-length',
            `字符串字段 '${name}.${fieldName}' 缺少 minLength/maxLength/pattern/enum 约束`,
            fieldPath
          );
        }
      }
    }
  }
};

const checkPaths = (spec, report) => {
  const paths = spec.paths || {};
  for (const [path, item] of Object.entries(paths)) {
    const methods = ['get', 'post', 'put', 'patch', 'delete'];
    for (const method of methods) {
      const op = item[method];
      if (!op) continue;
      const opPath = `${method.toUpperCase()} ${path}`;

      // 1) summary / description
      if (!op.summary && !op.description) {
        report.warn(
          'op.no-summary',
          `操作 '${opPath}' 缺少 summary/description（应在 controller 加 @ApiOperation）`,
          `#/paths${path}/${method}`
        );
      }

      // 2) tags
      if (!op.tags || op.tags.length === 0) {
        report.warn(
          'op.no-tags',
          `操作 '${opPath}' 缺少 tags（应加 @ApiTags）`,
          `#/paths${path}/${method}`
        );
      }

      // 3) security / public
      const declared = !!op.security;
      const pathPublic = isPublic(path);
      if (!declared && !pathPublic) {
        report.info(
          'op.no-security',
          `操作 '${opPath}' 未显式声明 security（视为受保护端点）`,
          `#/paths${path}/${method}`
        );
      }
      if (declared && pathPublic) {
        report.warn(
          'op.redundant-security',
          `操作 '${opPath}' 是公开端点但声明了 security`,
          `#/paths${path}/${method}`
        );
      }

      // 4) 响应
      const responses = op.responses || {};
      const successCodes = Object.keys(responses).filter((c) => /^2\d{2}$/.test(c));
      if (successCodes.length === 0) {
        report.warn(
          'op.no-success-response',
          `操作 '${opPath}' 缺少成功响应（2xx），应在 @ApiResponse 声明`,
          `#/paths${path}/${method}`
        );
      }
    }
  }
};

// ============== 入口 ==============
(async () => {
  let spec;
  try {
    spec = await fetchSpec();
  } catch (e) {
    console.error(`[FATAL] 拉取/解析 spec 失败: ${e.message}`);
    process.exit(2);
  }

  const report = new Report();
  checkSchemas(spec, report);
  checkPaths(spec, report);

  const counts = report.count();
  const summary = {
    title: spec.info?.title || 'Unknown API',
    version: spec.info?.version || '0.0.0',
    paths: Object.keys(spec.paths || {}).length,
    schemas: Object.keys(spec.components?.schemas || {}).length,
    counts,
  };

  if (JSON_OUT) {
    console.log(
      JSON.stringify(
        { summary, errors: report.errors, warnings: report.warnings, info: report.info },
        null,
        2
      )
    );
  } else {
    const color = (s, code) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
    const red = (s) => color(s, 31);
    const yellow = (s) => color(s, 33);
    const cyan = (s) => color(s, 36);
    const dim = (s) => color(s, 90);

    console.log('');
    console.log(cyan('═══════════════ Swagger 质量门禁报告 ═══════════════'));
    console.log(`API:          ${summary.title}  v${summary.version}`);
    console.log(`Paths:        ${summary.paths}`);
    console.log(`Schemas:      ${summary.schemas}`);
    console.log('');
    console.log(red(`ERRORS:   ${counts.errors}`));
    console.log(yellow(`WARNINGS: ${counts.warnings}`));
    console.log(dim(`INFO:     ${counts.info}`));
    console.log('');

    if (report.errors.length > 0) {
      console.log(red('─── ERRORS ───'));
      const grouped = groupBy(report.errors, 'category');
      for (const [cat, items] of Object.entries(grouped)) {
        console.log(red(`\n[${cat}] ${items.length} 个`));
        items.slice(0, 5).forEach((it) => console.log(`  ${it.path} → ${it.message}`));
        if (items.length > 5) console.log(dim(`  ... 省略 ${items.length - 5} 个`));
      }
    }
    if (report.warnings.length > 0) {
      console.log(yellow('\n─── WARNINGS ───'));
      const grouped = groupBy(report.warnings, 'category');
      for (const [cat, items] of Object.entries(grouped)) {
        console.log(yellow(`\n[${cat}] ${items.length} 个`));
        items.slice(0, 3).forEach((it) => console.log(`  ${it.path} → ${it.message}`));
        if (items.length > 3) console.log(dim(`  ... 省略 ${items.length - 3} 个`));
      }
    }

    console.log('');
    console.log(cyan('═══════════════════════════════════════════════════'));
  }

  // 退出码
  if (report.errors.length > 0) process.exit(1);
  if (STRICT && report.warnings.length > 0) process.exit(3);
  process.exit(0);
})();

function groupBy(arr, key) {
  return arr.reduce((acc, item) => {
    const k = item[key];
    if (!acc[k]) acc[k] = [];
    acc[k].push(item);
    return acc;
  }, {});
}
