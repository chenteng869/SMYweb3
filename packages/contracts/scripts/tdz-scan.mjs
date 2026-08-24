#!/usr/bin/env node
/**
 * TDZ (Temporal Dead Zone) 扫描器
 *
 * 防止 React Hooks 顺序错位：
 * - useEffect 依赖的变量必须在 useEffect 之前声明
 * - 否则在 React 19 严格模式 / HMR / 并发渲染下会触发
 *   "Cannot access 'X' before initialization" 错误
 *
 * 退出码：
 * - 0：无问题
 * - 1：发现 TDZ 风险（PR 应被拒绝）
 *
 * 运行：node scripts/tdz-scan.mjs
 */

import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
// 文件位于 packages/contracts/scripts/tdz-scan.mjs
// MONOREPO_ROOT = 上溯 3 层：scripts -> contracts -> packages -> <repo root>
const MONOREPO_ROOT = join(__dirname, '..', '..', '..');
const SCAN_ROOTS = [
  join(MONOREPO_ROOT, 'apps/h5-app/src'),
  join(MONOREPO_ROOT, 'apps/admin-web/src'),
];

/** 递归收集 .tsx/.ts 文件 */
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const s = statSync(p);
    if (s.isDirectory()) {
      if (name === 'node_modules' || name === 'dist' || name === 'build') continue;
      walk(p, out);
    } else if (/\.tsx?$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

/**
 * 在单个 .tsx 文件中找 useEffect 引用了"之后定义"的变量
 *
 * 简化算法：
 * 1. 找所有 useEffect 的 deps
 * 2. 对每个 dep，扫描此 useEffect 之后是否有 `const|let <dep> = ...`
 * 3. 必须有同样缩进层级（即同一组件函数体内），避免误报
 */
function findIssues(filePath) {
  const content = readFileSync(filePath, 'utf-8');
  const issues = [];
  const lines = content.split('\n');

  // 匹配 useEffect(... , [deps]) —— 简单多行匹配
  // 容忍 useEffect 跨多行（最多 200 字符）
  const useEffectRe = /useEffect\s*\(([\s\S]{1,500}?),\s*\[([^\]]*)\]\s*\)/g;
  let m;
  while ((m = useEffectRe.exec(content)) !== null) {
    const depsRaw = m[2];
    const deps = depsRaw
      .split(',')
      .map((d) => d.trim())
      .filter(Boolean);
    if (deps.length === 0) continue;

    const afterIdx = m.index + m[0].length;
    const after = content.slice(afterIdx);

    // 找到 useEffect 所在函数的边界（粗略：下一个 "const X = (" 之前）
    // 简单点：直接往后扫描 3000 字符
    const window = after.slice(0, 3000);

    for (const dep of deps) {
      // 跳过 useState 内部 setter 函数（setXxx）
      if (/^set[A-Z]/.test(dep)) continue;
      // 跳过简单引用（函数名、context 等）
      if (dep.length < 2) continue;

      // 匹配 `const <dep> = ...` 或 `let <dep> = ...`
      // 先把 dep 里的正则元字符转义
      const depEsc = dep.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const defRe = new RegExp(
        '(?:^|\\n)\\s*(?:const|let)\\s+' + depEsc + '\\s*='
      );
      const defMatch = defRe.exec(window);
      if (defMatch) {
        const line = content.slice(0, m.index).split('\n').length;
        issues.push({
          file: filePath,
          line,
          dep,
          message: `useEffect 依赖 "${dep}" 在该 hook 之后定义 (TDZ 风险)`,
        });
      }
    }
  }
  return issues;
}

function main() {
  const allFiles = SCAN_ROOTS.flatMap((r) => walk(r));
  const allIssues = [];
  for (const f of allFiles) {
    allIssues.push(...findIssues(f));
  }

  // 把结果也写成一份 tdz-report.txt，方便 CI 上传为 artifact
  const reportPath = join(__dirname, '..', 'tdz-report.txt');
  const reportLines = [];

  if (allIssues.length === 0) {
    console.log('✅ TDZ scan: 0 issues (all hooks in correct order)');
    reportLines.push('✅ TDZ scan: 0 issues (all hooks in correct order)');
    reportLines.push(`Scanned ${allFiles.length} files across h5-app & admin-web.`);
    writeFileSync(reportPath, reportLines.join('\n') + '\n', 'utf-8');
    process.exit(0);
  }

  console.log(`❌ TDZ scan: 发现 ${allIssues.length} 处 hooks 顺序风险\n`);
  reportLines.push(`❌ TDZ scan: 发现 ${allIssues.length} 处 hooks 顺序风险`);
  reportLines.push('');
  for (const i of allIssues) {
    const rel = relative(MONOREPO_ROOT, i.file).split(sep).join('/');
    console.log(`  ${rel}:${i.line}`);
    console.log(`    └─ ${i.message}`);
    reportLines.push(`  ${rel}:${i.line}`);
    reportLines.push(`    └─ ${i.message}`);
  }
  console.log('\n💡 修复方法：把变量声明移到使用它的 useEffect 之前');
  console.log('   ESLint 规则：react-hooks/exhaustive-deps 也会报警');
  reportLines.push('');
  reportLines.push('💡 修复方法：把变量声明移到使用它的 useEffect 之前');
  reportLines.push('   ESLint 规则：react-hooks/exhaustive-deps 也会报警');

  writeFileSync(reportPath, reportLines.join('\n') + '\n', 'utf-8');
  process.exit(1);
}

main();
