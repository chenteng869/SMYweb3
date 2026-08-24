import fs from 'fs';
import path from 'path';

const root = process.cwd();
const constPath = path.join(root, 'apps/admin-web/src/lib/constants.ts');
const i18nPath = path.join(root, 'apps/admin-web/src/lib/i18n.ts');
const outMd = path.join(root, 'docs/admin-web-i18n-inventory.md');
const outJson = path.join(root, 'docs/admin-web-i18n-inventory.json');

const constantsText = fs.readFileSync(constPath, 'utf8');
const i18nText = fs.readFileSync(i18nPath, 'utf8');

const menuItems = [];
{
  const menuRegex = /key:\s*'([^']+)'\s*,\s*label:\s*'([^']+)'\s*,\s*path:\s*'([^']*)'/g;
  let m;
  while ((m = menuRegex.exec(constantsText)) !== null) {
    menuItems.push({ key: m[1], zhLabel: m[2], path: m[3] });
  }
}

const pageTitles = [];
{
  const pageRegex = /^\s*'([^']+)'\s*:\s*'([^']+)'\s*,?$/gm;
  let m;
  while ((m = pageRegex.exec(constantsText)) !== null) {
    if (m[1].startsWith('/')) {
      pageTitles.push({ path: m[1], zhTitle: m[2] });
    }
  }
}

function extractBlock(text, blockName) {
  const re = new RegExp(`${blockName}\\s*:\\s*\\{([\\s\\S]*?)\\n\\s*\\}\\s*,`, 'm');
  const match = text.match(re);
  return match ? match[1] : '';
}

function extractMap(blockText) {
  const map = {};
  const pairRegex = /'([^']+)'\s*:\s*'([^']*)'/g;
  let m;
  while ((m = pairRegex.exec(blockText)) !== null) {
    map[m[1]] = m[2];
  }
  return map;
}

const zhBlock = extractBlock(i18nText, 'zh');
const enBlock = extractBlock(i18nText, 'en');
const zhMap = extractMap(zhBlock);
const enMap = extractMap(enBlock);

const allKeys = Array.from(new Set([...Object.keys(zhMap), ...Object.keys(enMap)])).sort();
const i18nRows = allKeys.map((key) => {
  const zh = zhMap[key] ?? '';
  const en = enMap[key] ?? '';
  const status = zh && en ? 'ok' : zh ? 'missing-en' : en ? 'missing-zh' : 'empty';
  return { key, zh, en, status };
});

const menuMissing = menuItems
  .map((m) => ({
    ...m,
    suggestedKey: `menu.${m.key}`,
  }))
  .filter((m) => !(m.suggestedKey in zhMap || m.suggestedKey in enMap));

const report = {
  generatedAt: new Date().toISOString(),
  menuCount: menuItems.length,
  pageTitleCount: pageTitles.length,
  i18nZhCount: Object.keys(zhMap).length,
  i18nEnCount: Object.keys(enMap).length,
  i18nAllKeysCount: allKeys.length,
  i18nMissingEnCount: i18nRows.filter((r) => r.status === 'missing-en').length,
  i18nMissingZhCount: i18nRows.filter((r) => r.status === 'missing-zh').length,
  menuLikelyMissingKeyCount: menuMissing.length,
  menuItems,
  pageTitles,
  i18n: i18nRows,
  menuLikelyMissing: menuMissing,
};

fs.writeFileSync(outJson, JSON.stringify(report, null, 2), 'utf8');

const md = [];
md.push('# Admin Web 多语言词条盘点');
md.push('');
md.push(`- 生成时间: ${new Date(report.generatedAt).toLocaleString('zh-CN', { hour12: false })}`);
md.push(`- 菜单项: ${report.menuCount}`);
md.push(`- PAGE_TITLES 路由标题数: ${report.pageTitleCount}`);
md.push(`- i18n zh 键数: ${report.i18nZhCount}`);
md.push(`- i18n en 键数: ${report.i18nEnCount}`);
md.push(`- i18n 总键数: ${report.i18nAllKeysCount}`);
md.push(`- 缺失 en: ${report.i18nMissingEnCount}`);
md.push(`- 缺失 zh: ${report.i18nMissingZhCount}`);
md.push(`- 菜单疑似缺失 key: ${report.menuLikelyMissingKeyCount}`);
md.push('');

md.push('## 1) 菜单词条（当前中文）');
md.push('| key | 中文label | path |');
md.push('|---|---|---|');
for (const r of menuItems) md.push(`| ${r.key} | ${r.zhLabel} | ${r.path} |`);
md.push('');

md.push('## 2) 路由标题词条（PAGE_TITLES）');
md.push('| path | 中文标题 |');
md.push('|---|---|');
for (const r of pageTitles) md.push(`| ${r.path} | ${r.zhTitle} |`);
md.push('');

md.push('## 3) i18n 词条（中英）');
md.push('| key | zh | en | status |');
md.push('|---|---|---|---|');
for (const r of i18nRows) md.push(`| ${r.key} | ${r.zh} | ${r.en} | ${r.status} |`);
md.push('');

md.push('## 4) 菜单疑似未纳入 i18n 的条目');
md.push('| menu key | 中文label | path | 建议key |');
md.push('|---|---|---|---|');
for (const r of menuMissing) md.push(`| ${r.key} | ${r.zhLabel} | ${r.path} | ${r.suggestedKey} |`);

fs.writeFileSync(outMd, md.join('\n'), 'utf8');
console.log(outMd);
console.log(outJson);
