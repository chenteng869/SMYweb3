/**
 * Feature 对齐验证脚本
 *
 * 扫描实际路由 vs 真理表，输出不一致清单：
 * - admin 端有但真理表未登记的路由
 * - 真理表登记了 admin 路径但实际未实现的
 * - H5 端有但真理表未登记的路由
 * - 真理表登记了 H5 路径但实际未实现的
 * - admin-web MENU 节点必须绑定到 feature（v2）
 * - 绑定表里的 menuPath 必须能在 admin-web App.tsx 找到（v2）
 *
 * 运行：npx tsx scripts/verify-alignment.ts
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  FEATURES,
  type FeatureKey,
  findFeatureByAdminPath,
  findFeatureByH5Path,
} from '../src/features';
import { MENU_BINDING, findBindingByPath } from '../src/menuMapping';

// ─── 路径常量 ───
const __dirname = dirname(fileURLToPath(import.meta.url));
const MONOREPO_ROOT = resolve(__dirname, '../../..');
const ADMIN_WEB_APP = join(MONOREPO_ROOT, 'apps/admin-web/src/App.tsx');
const H5_APP = join(MONOREPO_ROOT, 'apps/h5-app/src/App.tsx');
const ADMIN_WEB_MENU = join(MONOREPO_ROOT, 'apps/admin-web/src/lib/constants.ts');

// ─── 提取路由 ───
function extractRoutes(filePath: string): string[] {
  const content = readFileSync(filePath, 'utf-8');
  const routes: string[] = [];
  // 1) <Route path="xxx" ...> — 匹配标准 path 属性
  const pathRegex = /<Route\s+[^>]*\bpath="([^"]+)"/g;
  let m;
  while ((m = pathRegex.exec(content)) !== null) {
    routes.push(m[1]);
  }
  // 2) <Route index ...> — index 路由（默认路径 /）
  if (/<Route\s+[^>]*\bindex\b/.test(content)) {
    routes.push('/');
  }
  return routes;
}

// ─── 提取 admin-web MENU 节点 key → path（栈式处理嵌套 children） ───
function extractMenuKeys(filePath: string): Map<string, string> {
  const result = new Map<string, string>();
  const content = readFileSync(filePath, 'utf-8');
  // 找 export const MENU 后到 = [ 之间的内容，然后取 [ 起点
  const declRegex = /export\s+const\s+MENU\b[^=]*=\s*\[/;
  const declMatch = content.match(declRegex);
  if (!declMatch) return result;
  const arrayStart = declMatch.index! + declMatch[0].length - 1;

  // 用 { 起始位置栈：每遇到 { 入栈，每遇到 } 出栈并解析一个完整的 { ... } 块
  // 这能自动处理任意深度的 children 嵌套
  const stack: number[] = [];
  let i = arrayStart;
  while (i < content.length) {
    const c = content[i];
    if (c === '{') {
      stack.push(i);
    } else if (c === '}') {
      const blockStart = stack.pop();
      if (blockStart !== undefined) {
        const block = content.slice(blockStart, i + 1);
        const keyM = block.match(/\bkey:\s*['"]([^'"]+)['"]/);
        if (keyM) {
          const pathM = block.match(/\bpath:\s*['"]([^'"]*)['"]/);
          const k = keyM[1];
          const p = pathM ? pathM[1] : '';
          if (!result.has(k)) result.set(k, p);
        }
      }
    } else if (c === ']' && stack.length === 0 && i > arrayStart + 50) {
      // 顶层 MENU 数组的 ] 且栈空时停止
      break;
    }
    i++;
  }
  return result;
}

function extractMenuKeyList(filePath: string): string[] {
  return [...extractMenuKeys(filePath).keys()];
}

// ─── 报告类型 ───
interface Issue {
  severity: 'error' | 'warn' | 'info';
  side: 'admin' | 'h5' | 'menu';
  path: string;
  kind: 'unregistered' | 'missing' | 'unbound' | 'orphan-binding' | 'placeholder';
  message: string;
  feature?: FeatureKey;
}

function check(
  side: 'admin' | 'h5',
  fileRoutes: string[],
  findFn: (p: string) => FeatureKey | undefined,
  declaredPaths: string[],
): Issue[] {
  const issues: Issue[] = [];
  const actual = new Set(fileRoutes);
  const declared = new Set(declaredPaths);

  // 1) 实际有但真理表未登记
  for (const p of fileRoutes) {
    if (!findFn(p)) {
      issues.push({
        severity: 'warn',
        side,
        path: p,
        kind: 'unregistered',
        message: `实际路由 "${p}" 未在真理表中登记`,
      });
    }
  }

  // 2) 真理表登记了但实际未实现
  for (const p of declaredPaths) {
    if (p.includes(':')) continue; // 跳过动态参数占位符
    // 静态前缀匹配：truth table "/banks/list" 实际可能写成 "banks/list"
    const bare = p.replace(/^\//, '');
    const found =
      actual.has(p) ||
      actual.has(bare) ||
      [...actual].some((a) => a === bare || a === p);
    if (!found) {
      issues.push({
        severity: 'error',
        side,
        path: p,
        kind: 'missing',
        message: `真理表登记了 "${p}" 但实际代码中未找到对应 Route`,
      });
    }
  }

  return issues;
}

/** 检查 menu binding 完整性 */
function checkMenuBinding(
  menuKeys: string[],
  adminRoutes: string[],
  menuPathByKey: Map<string, string>,
): Issue[] {
  const issues: Issue[] = [];
  const boundKeys = new Set(Object.keys(MENU_BINDING));
  const menuKeySet = new Set(menuKeys);
  const adminRouteSet = new Set([...adminRoutes, ...adminRoutes.map((r) => '/' + r)]);
  // 提取所有 catch-all 路由的前缀（如 'system'），用于前缀匹配
  const prefixRoutes = adminRoutes
    .filter((r) => /^[^*?]+\/\*$/.test('/' + r))
    .map((r) => '/' + r.replace(/\/\*$/, ''));

  // 1) 实际 MENU 节点有但未绑定（label 节点除外）
  for (const key of menuKeys) {
    if (!boundKeys.has(key)) {
      // 视觉标签（path 为空）允许在 menuMapping 里显式声明为 label，但不应"漏"
      if (menuPathByKey.get(key) === '') {
        issues.push({
          severity: 'warn',
          side: 'menu',
          path: key,
          kind: 'unbound',
          message: `admin-web 视觉标签 "${key}" 需在 menuMapping.ts 显式声明为 kind: 'label'`,
        });
      } else {
        issues.push({
          severity: 'error',
          side: 'menu',
          path: key,
          kind: 'unbound',
          message: `admin-web MENU 节点 "${key}" 未在 menuMapping.ts 绑定 feature`,
        });
      }
    }
  }

  // 2) 绑定了但 MENU 数组里没这个 key（孤儿 binding）
  for (const key of boundKeys) {
    if (!menuKeySet.has(key)) {
      issues.push({
        severity: 'warn',
        side: 'menu',
        path: key,
        kind: 'orphan-binding',
        message: `menuMapping.ts 里的 "${key}" 在 admin-web MENU 数组中找不到`,
      });
    }
  }

  // 3) 按 kind 校验 binding 内容
  for (const [key, binding] of Object.entries(MENU_BINDING)) {
    // 3.1) feature 必须存在（label 除外）
    if (binding.kind !== 'label' && (!binding.feature || !FEATURES[binding.feature])) {
      issues.push({
        severity: 'error',
        side: 'menu',
        path: key,
        kind: 'unbound',
        message: `binding "${key}" 引用了不存在的 feature "${binding.feature ?? '(空)'}"`,
        feature: binding.feature,
      });
    }

    // 3.2) page 类型：menuPath 必须命中 Route
    if (binding.kind === 'page' && binding.menuPath) {
      if (!matchesAdminRoute(binding.menuPath, adminRouteSet, prefixRoutes)) {
        issues.push({
          severity: 'error',
          side: 'menu',
          path: binding.menuPath,
          kind: 'missing',
          message: `binding "${key}" 的 menuPath "${binding.menuPath}" 在 admin-web App.tsx 中找不到对应 Route`,
          feature: binding.feature,
        });
      }
    }

    // 3.3) group 类型：menuPath 应是某个已存在 Route 的前缀（可指向首个子页）
    if (binding.kind === 'group' && binding.menuPath) {
      if (!matchesAdminRoute(binding.menuPath, adminRouteSet, prefixRoutes) &&
          !adminRouteSet.has(binding.menuPath.replace(/\/$/, ''))) {
        // group 不强制要求路径命中 Route（很多 group 是容器，path 仅为参考），
        // 但若指定了路径，路径应在 admin 路由集合内（或其前缀被 catch-all 覆盖）
        const normPath = binding.menuPath.replace(/\/$/, '');
        const hasPrefix = prefixRoutes.some((p) => normPath === p || normPath.startsWith(p + '/'));
        if (!hasPrefix) {
          issues.push({
            severity: 'warn',
            side: 'menu',
            path: binding.menuPath,
            kind: 'missing',
            message: `binding "${key}" (group) 的 menuPath "${binding.menuPath}" 不是任何 admin Route 的前缀，建议改为第一个子页路径`,
            feature: binding.feature,
          });
        }
      }
    }
    // 3.4) label 类型：menuPath 应为空
    if (binding.kind === 'label' && binding.menuPath) {
      issues.push({
        severity: 'warn',
        side: 'menu',
        path: key,
        kind: 'placeholder',
        message: `label 类型 binding "${key}" 的 menuPath 应为空字符串`,
        feature: binding.feature,
      });
    }
  }

  return issues;
}

/** 判断 menuPath 是否命中 admin 实际路由（精确或前缀） */
function matchesAdminRoute(
  menuPath: string,
  adminRouteSet: Set<string>,
  prefixRoutes: string[],
): boolean {
  if (menuPath === '/') return true;
  const norm = menuPath.replace(/^\//, '');
  // 精确命中（带或不带前导斜杠）
  if (adminRouteSet.has(menuPath) || adminRouteSet.has('/' + norm)) return true;
  // 前缀命中（被 catch-all 覆盖）
  return prefixRoutes.some((p) => menuPath === p || menuPath.startsWith(p + '/'));
}

// ─── 主流程 ───
function main() {
  console.log('╔════════════════════════════════════════════════════╗');
  console.log('║   SMYweb3 Feature 对齐验证（admin-web ⇄ h5-app）    ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  // 提取实际路由
  const adminActual = extractRoutes(ADMIN_WEB_APP);
  const h5Actual = extractRoutes(H5_APP);
  const menuKeyMap = extractMenuKeys(ADMIN_WEB_MENU);
  const menuKeys = [...menuKeyMap.keys()];

  console.log(`📂 admin-web 实际路由: ${adminActual.length} 条`);
  console.log(`📂 h5-app    实际路由: ${h5Actual.length} 条`);
  console.log(`📋 真理表登记 feature: ${Object.keys(FEATURES).length} 个`);
  console.log(`🔗 admin-web MENU 节点: ${menuKeys.length} 个\n`);

  // 准备真理表路径
  const adminDeclared: string[] = [];
  const h5Declared: string[] = [];
  for (const feature of Object.values(FEATURES)) {
    if (feature.admin) adminDeclared.push(...feature.admin);
    if (feature.h5) h5Declared.push(...feature.h5.paths);
  }

  // 对比
  const adminIssues = check('admin', adminActual, findFeatureByAdminPath, adminDeclared);
  const h5Issues = check('h5', h5Actual, findFeatureByH5Path, h5Declared);
  const menuIssues = checkMenuBinding(menuKeys, adminActual, menuKeyMap);

  const allIssues = [...adminIssues, ...h5Issues, ...menuIssues];
  const errorCount = allIssues.filter((i) => i.severity === 'error').length;
  const warnCount = allIssues.filter((i) => i.severity === 'warn').length;

  // 按 feature 分组输出
  console.log('─'.repeat(60));
  console.log(`📊 不一致汇总: ${errorCount} 个 error / ${warnCount} 个 warn`);
  console.log(`   - 路由对齐: ${adminIssues.length + h5Issues.length} 条`);
  console.log(`   - 菜单绑定: ${menuIssues.length} 条\n`);

  // 按 feature 分类
  const byFeature = new Map<FeatureKey | '(no-feature)' | '(menu)', Issue[]>();
  for (const issue of allIssues) {
    let key: any;
    if (issue.side === 'menu' && !issue.feature) key = '(menu)';
    else key = issue.feature ?? '(no-feature)';
    if (!byFeature.has(key)) byFeature.set(key, []);
    byFeature.get(key)!.push(issue);
  }

  if (allIssues.length === 0) {
    console.log('✅ 全部对齐，无需修复\n');
  } else {
    for (const [featureKey, issues] of byFeature.entries()) {
      const featureDef = featureKey === '(menu)' || featureKey === '(no-feature)'
        ? null
        : FEATURES[featureKey];
      const title = featureDef
        ? `${featureKey}（${featureDef.label}）`
        : featureKey === '(menu)'
          ? '🔗 菜单绑定'
          : featureKey;
      console.log(`\n🔸 ${title}  [${issues.length} 条]`);
      for (const i of issues) {
        const icon = i.severity === 'error' ? '✖' : i.severity === 'warn' ? '⚠' : 'ℹ';
        console.log(`  ${icon} [${i.side}] ${i.kind.padEnd(15)} ${i.path}`);
        console.log(`     └─ ${i.message}`);
      }
    }

    // 总结建议
    console.log('\n' + '═'.repeat(60));
    console.log('📝 建议修复顺序：');
    console.log('  1. 真理表缺失的 admin 路由 → 补到对应 feature 或新建 feature');
    console.log('  2. 真理表登记但实际未实现的路由 → 实现代码或从真理表移除');
    console.log('  3. H5 与 admin 路径命名不一致 → 在真理表标注映射关系');
    console.log('  4. admin-web MENU 节点未绑定 → 在 menuMapping.ts 加 binding');
    console.log('  5. 孤儿 binding → 删 menuMapping.ts 里未使用的条目');
    console.log('═'.repeat(60));
  }

  // 写 JSON 报告（无论是否对齐都写，方便 CI artifact）
  const reportPath = resolve(__dirname, '../verify-report.json');
  writeFileSync(
    reportPath,
    JSON.stringify(
      {
        timestamp: new Date().toISOString(),
        adminActual: adminActual.length,
        h5Actual: h5Actual.length,
        menuKeys: menuKeys.length,
        features: Object.keys(FEATURES).length,
        errorCount,
        warnCount,
        byFeature: Object.fromEntries(
          [...byFeature.entries()].map(([k, v]) => [
            k,
            v.map((i) => ({
              severity: i.severity,
              side: i.side,
              path: i.path,
              kind: i.kind,
              message: i.message,
            })),
          ]),
        ),
      },
      null,
      2,
    ),
    'utf-8',
  );
  console.log(`📄 详细报告已写入: ${reportPath}`);

  process.exit(errorCount > 0 ? 1 : 0);
}

main();
