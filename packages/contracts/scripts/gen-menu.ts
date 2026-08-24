/**
 * 菜单绑定生成脚本
 *
 * 输入：真理表 (features.ts) + 菜单绑定 (menuMapping.ts)
 * 输出：
 * 1. menu-binding.generated.json  —— feature→menu→h5 交叉引用文档
 * 2. menu-binding.generated.ts    —— admin-web 可直接 import 的 TS 模块
 *
 * 运行：npx tsx scripts/gen-menu.ts
 */

import { writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES, findFeatureByAdminPath } from '../src/features';
import { MENU_BINDING, findMenuKeysByFeature } from '../src/menuMapping';

const __dirname = dirname(fileURLToPath(import.meta.url));

interface GeneratedNode {
  feature: string;
  featureLabel: string;
  menuKeys: string[];
  h5Paths: string[];
  showH5Link: boolean;
}

function main() {
  console.log('╔════════════════════════════════════════════════════╗');
  console.log('║     菜单绑定生成（真理表 ⇄ admin-web 菜单）         ║');
  console.log('╚════════════════════════════════════════════════════╝\n');

  // 按 feature 聚合
  const byFeature = new Map<string, GeneratedNode>();
  for (const [key, feature] of Object.entries(FEATURES)) {
    if (feature.h5?.granularity === 'mobileOnly' || feature.h5?.granularity === 'adminOnly') {
      // 平台级 / 后台专属 skip
    }
    byFeature.set(key, {
      feature: key,
      featureLabel: feature.label,
      menuKeys: [],
      h5Paths: feature.h5?.paths ?? [],
      showH5Link: false,
    });
  }

  // 把 menuKey 归到 feature 下（label 节点是纯视觉，不归到任何 feature）
  let boundCount = 0;
  for (const [menuKey, binding] of Object.entries(MENU_BINDING)) {
    if (binding.kind === 'label' || !binding.feature) {
      // label 节点是纯视觉分组，不归到任何 feature
      continue;
    }
    const node = byFeature.get(binding.feature);
    if (!node) {
      console.warn(`⚠ menuKey "${menuKey}" → feature "${binding.feature}" 不存在于真理表`);
      continue;
    }
    node.menuKeys.push(menuKey);
    if (binding.showH5Link) node.showH5Link = true;
    boundCount++;
  }

  // 反向校验：每个绑定（非 label）的 menuPath 都对应真理表里的一个实际 admin 路径
  const orphans: string[] = [];
  for (const [menuKey, binding] of Object.entries(MENU_BINDING)) {
    if (binding.kind === 'label') continue;
    if (!binding.menuPath) continue;
    if (!findFeatureByAdminPath(binding.menuPath)) {
      orphans.push(`"${menuKey}" → "${binding.menuPath}" 未在真理表 admin 路径里`);
    }
  }

  console.log(`📊 feature 总数: ${byFeature.size}`);
  console.log(`🔗 menuKey 总数: ${boundCount}`);
  console.log(`⚠  孤儿绑定: ${orphans.length}\n`);

  if (orphans.length) {
    orphans.forEach((o) => console.log(`  - ${o}`));
  }

  // ─── 写 JSON 文档 ───
  const json = {
    timestamp: new Date().toISOString(),
    summary: {
      features: byFeature.size,
      boundMenuKeys: boundCount,
      orphans: orphans.length,
      featuresWithH5Link: [...byFeature.values()].filter((n) => n.showH5Link).length,
    },
    bindings: Object.fromEntries(
      [...byFeature.entries()]
        .filter(([, n]) => n.menuKeys.length > 0 || n.h5Paths.length > 0)
        .map(([key, n]) => [key, n]),
    ),
    orphanList: orphans,
  };
  const jsonPath = resolve(__dirname, '../menu-binding.generated.json');
  writeFileSync(jsonPath, JSON.stringify(json, null, 2), 'utf-8');
  console.log(`\n📄 JSON 文档: ${jsonPath}`);

  // ─── 写 TS 模块（admin-web 引用） ───
  const ts = `// ⚠️ 自动生成，请勿手改！
// 由 scripts/gen-menu.ts 生成，请修改 packages/contracts/src/menuMapping.ts 后重新跑 gen-menu
import type { FeatureKey } from './features';

export interface MenuNodeBinding {
  feature: FeatureKey;
  menuKey: string;
  menuPath: string;
  showH5Link: boolean;
  h5Paths: string[];
}

/** feature → H5 同源路径（用于 admin 侧边栏显示"也在 H5 端"链接） */
export const H5_PATHS_BY_FEATURE: Record<string, string[]> = ${JSON.stringify(
    Object.fromEntries(
      [...byFeature.entries()].map(([k, n]) => [k, n.h5Paths]),
    ),
    null,
    2,
  )};

/** feature → admin menu key 列表（用于 admin 侧边栏 hover 提示） */
export const MENU_KEYS_BY_FEATURE: Record<string, string[]> = ${JSON.stringify(
    Object.fromEntries(
      [...byFeature.entries()].map(([k, n]) => [k, n.menuKeys]),
    ),
    null,
    2,
  )};

/** 总条目统计 */
export const MENU_BINDING_STATS = {
  features: ${byFeature.size},
  menuKeys: ${boundCount},
  generatedAt: '${new Date().toISOString()}',
} as const;
`;
  const tsPath = resolve(__dirname, '../src/menuBinding.generated.ts');
  writeFileSync(tsPath, ts, 'utf-8');
  console.log(`📄 TS 模块:   ${tsPath}`);

  // ─── 打印最有用的交叉表 ───
  console.log('\n' + '═'.repeat(60));
  console.log('🌐 跨端映射（前 15 条）');
  console.log('═'.repeat(60));
  const crossRef = [...byFeature.values()]
    .filter((n) => n.menuKeys.length > 0 && n.h5Paths.length > 0)
    .slice(0, 15);
  for (const node of crossRef) {
    console.log(`\n  ${node.feature} (${node.featureLabel})`);
    console.log(`    admin: ${node.menuKeys.slice(0, 3).join(', ')}${node.menuKeys.length > 3 ? ' ...' : ''}`);
    console.log(`    h5:    ${node.h5Paths.join(', ')}`);
  }
}

main();
