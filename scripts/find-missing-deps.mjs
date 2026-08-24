#!/usr/bin/env node
/**
 * find-missing-deps.mjs
 * 分析 dist/main.js 的 require 树，找出所有 .pnpm 中的实际包路径
 */
import { promises as fs } from 'fs';
import path from 'path';
import { execSync } from 'child_process';

const ROOT = 'd:/3、系统项目开发/trae_projects/SMYweb3.020260527';
const DIST = path.join(ROOT, 'apps', 'api', 'dist');
const PNPM = path.join(ROOT, 'node_modules', '.pnpm');
const TARGET = path.join(ROOT, 'node_modules');

const errors = [];
const needed = new Set();

async function walk(dir, base = '') {
  let entries;
  try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    if (e.isDirectory()) {
      await walk(path.join(dir, e.name), base ? `${base}/${e.name}` : e.name);
    } else if (e.name.endsWith('.js')) {
      const content = await fs.readFile(path.join(dir, e.name), 'utf-8').catch(() => '');
      // 匹配 require('xxx') 和 from 'xxx'
      const re = /(?:require\(['"]([^'"]+)['"]\)|from\s+['"]([^'"]+)['"])/g;
      let m;
      while ((m = re.exec(content)) !== null) {
        const dep = m[1] || m[2];
        if (dep.startsWith('.') || dep.startsWith('/')) continue;
        const name = dep.startsWith('@') ? dep.split('/').slice(0, 2).join('/') : dep.split('/')[0];
        needed.add(name);
      }
    }
  }
}

async function main() {
  console.log('Walking dist files...');
  await walk(DIST);
  console.log(`Found ${needed.size} unique package references`);

  // 对每个需要的包，尝试从 .pnpm 找到实际位置并复制
  for (const pkg of needed) {
    const targetPath = path.join(TARGET, pkg);
    // 检查 .pnpm 中所有可能包含这个包的目录
    const pnpmDirs = await fs.readdir(PNPM, { withFileTypes: true });
    let found = false;
    for (const dir of pnpmDirs) {
      if (!dir.isDirectory()) continue;
      const candidate = path.join(PNPM, dir.name, 'node_modules', pkg);
      try {
        await fs.access(candidate);
        // 找到这个包了！复制到 root
        await fs.mkdir(targetPath, { recursive: true });
        try {
          execSync(`robocopy "${candidate}" "${targetPath}" /E /NFL /NDL /NJH /NJS /NP /R:0 /W:0`, { stdio: 'pipe' });
        } catch {}
        found = true;
        break;
      } catch {}
    }
    if (!found) {
      // 也许这个包就是 node_modules 直接的，不在 .pnpm
      const direct = path.join(TARGET, pkg);
      try { await fs.access(direct); found = true; } catch {}
    }
    if (!found) {
      errors.push(`NOT FOUND: ${pkg}`);
    }
  }

  console.log(`\n=== Done ===`);
  if (errors.length > 0) {
    console.log(`\nMissing packages (${errors.length}):`);
    errors.slice(0, 30).forEach(e => console.log('  -', e));
  } else {
    console.log('All required packages are present.');
  }
}

main().catch(e => { console.error('FATAL:', e); process.exit(1); });
