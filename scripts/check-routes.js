/**
 * 路由完整性检查脚本
 *
 * 用法: node scripts/check-routes.js [--admin] [--h5]
 *
 * 功能:
 * 1. 读取前端路由配置文件
 * 2. 读取后端 Controller 路由定义
 * 3. 对比前端调用的API路径是否在后端存在
 * 4. 报告缺失的API（404风险）
 */

const fs = require('fs');
const path = require('path');

// 配置
const PROJECT_ROOT = path.join(__dirname, '..');
const ADMIN_WEB_SRC = path.join(PROJECT_ROOT, 'apps', 'admin-web', 'src');
const H5_APP_SRC = path.join(PROJECT_ROOT, 'apps', 'h5-app', 'src');
const BACKEND_SRC = path.join(PROJECT_ROOT, 'apps', 'backend', 'src'); // 后端路径（根据实际情况调整）

// 颜色输出
const colors = {
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

function log(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

/**
 * 从 TypeScript/JavaScript 文件中提取 API 路径
 */
function extractApiPaths(filePath) {
  try {
    const content = fs.readFileSync(filePath, 'utf-8');
    const paths = new Set();

    // 匹配各种 API 路径模式
    const patterns = [
      // api.get('/path') 或 api.post('/path')
      /\.(get|post|put|delete|patch)\s*\(\s*['"`]([^'"`]+)['"`]/g,
      // fetch('/api/path')
      /fetch\s*\(\s*['"`]([^'"`]*\/api\/[^'"`]*)['"`]/g,
      // h5Api.get('/path')
      /(h5|h5Api|apiClient|api)\.\w+\s*\(\s*['"`]([^'"`]+)['"`]/g,
      // URL 模板字符串
      /\$\{[^}]+\}['"`]?\s*\+\s*['"`]?([^'"`\s]+)/g,
    ];

    for (const pattern of patterns) {
      let match;
      while ((match = pattern.exec(content)) !== null) {
        let extractedPath = match[2] || match[1];
        // 清理路径
        if (extractedPath.startsWith('/api')) {
          paths.add(extractedPath);
        } else if (extractedPath.startsWith('/')) {
          paths.add(`/api${extractedPath}`);
        }
      }
    }

    return Array.from(paths);
  } catch (error) {
    return [];
  }
}

/**
 * 从后端 Controller 文件中提取路由定义
 */
function extractBackendRoutes(dirPath) {
  const routes = new Set();

  function traverseDir(currentPath) {
    if (!fs.existsSync(currentPath)) return;

    const files = fs.readdirSync(currentPath);

    for (const file of files) {
      const filePath = path.join(currentPath, file);
      const stat = fs.statSync(filePath);

      if (stat.isDirectory()) {
        traverseDir(filePath);
      } else if (file.endsWith('.ts') || file.endsWith('.js')) {
        try {
          const content = fs.readFileSync(filePath, 'utf-8');

          // 匹配 NestJS 装饰器
          const patterns = [
            // @Get('path'), @Post('path'), etc.
            /@(Get|Post|Put|Delete|Patch)\s*\(\s*['"`]([^'"`]*)['"`]/g,
            // @Controller('prefix')
            /@Controller\s*\(\s*['"`]([^'"`]*)['"`]/g,
          ];

          let controllerPrefix = '';
          for (const pattern of patterns) {
            let match;
            while ((match = pattern.exec(content)) !== null) {
              const decorator = match[1];
              const routePath = match[2];

              if (decorator === 'Controller') {
                controllerPrefix = routePath;
              } else if (routePath) {
                const fullPath = `/api${controllerPrefix}${routePath}`.replace(/\/+/g, '/');
                routes.add(fullPath);
              }
            }
          }

          // 也匹配 Express/Koa 风格
          const expressPatterns = [
            /\.get\s*\(\s*['"`]([^'"`]+)['"`]/g,
            /\.post\s*\(\s*['"`]([^'"`]+)['"`]/g,
            /\.put\s*\(\s*['"`]([^'"`]+)['"`]/g,
            /\.delete\s*\(\s*['"`]([^'"`]+)['"`]/g,
            /router\.(get|post|put|delete)\s*\(\s*['"`]([^'"`]+)['"`]/g,
          ];

          for (const pattern of expressPatterns) {
            let match;
            while ((match = pattern.exec(content)) !== null) {
              const routePath = match[2] || match[1];
              routes.add(`/api${routePath}`);
            }
          }
        } catch (error) {
          // 忽略读取错误
        }
      }
    }
  }

  traverseDir(dirPath);
  return Array.from(routes);
}

/**
 * 递归查找目录下的所有源文件
 */
function findSourceFiles(dir, extensions = ['.ts', '.tsx', '.js', '.jsx']) {
  const files = [];

  function traverse(currentPath) {
    if (!fs.existsSync(currentPath)) return;

    const entries = fs.readdirSync(currentPath);

    for (const entry of entries) {
      const fullPath = path.join(currentPath, entry);
      const stat = fs.statSync(fullPath);

      if (stat.isDirectory() && entry !== 'node_modules' && entry !== '.git' && entry !== 'dist') {
        traverse(fullPath);
      } else if (extensions.some(ext => entry.endsWith(ext))) {
        files.push(fullPath);
      }
    }
  }

  traverse(dir);
  return files;
}

/**
 * 规范化路径用于比较（移除动态参数）
 */
function normalizeRoute(routePath) {
  return routePath
    .replace(/\/:\w+/g, '/:param')  // Express 风格参数
    .replace(\/\$\{[^}]+\}/g, '/:param') // 模板参数
    .replace(\/\d+/g, '/:id');       // 数字 ID
}

/**
 * 主函数
 */
async function main() {
  console.log('');
  log('blue', '==========================================');
  log('blue', '  路由完整性检查工具');
  log('blue', '  SMYweb3.0 - Phase 8 前端真实化');
  log('blue', '==========================================');
  console.log('');

  const args = process.argv.slice(2);
  const checkAdmin = args.includes('--admin');
  const checkH5 = args.includes('--h5');
  const checkAll = !checkAdmin && !checkH5;

  // 收集所有前端 API 调用
  const allFrontendPaths = [];
  const frontendFileMap = {};

  if (checkAll || checkAdmin) {
    log('green', `📂 扫描 Admin Web: ${ADMIN_WEB_SRC}`);
    const adminFiles = findSourceFiles(ADMIN_WEB_SRC);
    for (const file of adminFiles) {
      const paths = extractApiPaths(file);
      if (paths.length > 0) {
        allFrontendPaths.push(...paths);
        frontendFileMap[path.relative(ADMIN_WEB_SRC, file)] = paths;
      }
    }
    console.log(`   找到 ${adminFiles.length} 个文件，提取 ${allFrontendPaths.length} 个 API 路径\n`);
  }

  if (checkAll || checkH5) {
    log('green', `📂 扫描 H5 App: ${H5_APP_SRC}`);
    const h5Files = findSourceFiles(H5_APP_SRC);
    let h5PathCount = 0;
    for (const file of h5Files) {
      const paths = extractApiPaths(file);
      if (paths.length > 0) {
        allFrontendPaths.push(...paths);
        h5PathCount += paths.length;
        frontendFileMap[path.relative(H5_APP_SRC, file)] = paths;
      }
    }
    console.log(`   找到 ${h5Files.length} 个文件，提取 ${h5PathCount} 个 API 路径\n`);
  }

  // 收集后端路由（如果存在）
  let backendRoutes = [];
  if (fs.existsSync(BACKEND_SRC)) {
    log('green', `📂 扫描后端路由: ${BACKEND_SRC}`);
    backendRoutes = extractBackendRoutes(BACKEND_SRC);
    console.log(`   提取 ${backendRoutes.length} 个后端路由\n`);
  } else {
    log('yellow', `⚠️ 后端路径不存在: ${BACKEND_SRC}`);
    log('yellow', '   跳过后端路由对比（仅报告前端 API 调用）\n');
  }

  // 输出报告
  log('blue', '==========================================');
  log('blue', '  📊 检查报告');
  log('blue', '==========================================');
  console.log('');

  // 1. 列出所有前端调用的 API 路径
  log('green', '✅ 前端 API 调用汇总:');
  const uniquePaths = [...new Set(allFrontendPaths)];
  uniquePaths.sort().forEach((p, i) => {
    console.log(`   ${i + 1}. ${p}`);
  });
  console.log('');

  // 2. 如果有后端路由，进行对比
  if (backendRoutes.length > 0) {
    const normalizedBackend = new Set(backendRoutes.map(normalizeRoute));
    const missingRoutes = [];

    for (const frontendPath of uniquePaths) {
      const normalized = normalizeRoute(frontendPath);
      if (!normalizedBackend.has(normalized) &&
          !normalizedBackend.some(br => normalized.includes(br) || br.includes(normalized))) {
        missingRoutes.push(frontendPath);
      }
    }

    if (missingRoutes.length > 0) {
      log('red', `❌ 可能缺失的后端路由 (${missingRoutes.length}):`);
      missingRoutes.forEach(r => {
        console.log(`   ⚠ ${r}`);
      });
      console.log('');
      log('yellow', '提示: 这些路由可能返回 404，请确认后端是否已实现。');
    } else {
      log('green', '✅ 所有前端 API 路径均可在后端找到匹配！');
    }
  }

  // 3. 输出按文件分组的详情
  console.log('\n');
  log('blue', '📄 按 API 文件分组:');
  for (const [file, paths] of Object.entries(frontendFileMap)) {
    console.log(`\n   ${colors.blue}${file}${colors.reset}:`);
    paths.forEach(p => {
      console.log(`     • ${p}`);
    });
  }

  // 4. 统计信息
  console.log('\n');
  log('blue', '==========================================');
  log('blue', '📈 统计信息');
  log('blue', '==========================================');
  console.log(`   前端 API 调用总数: ${allFrontendPaths.length}`);
  console.log(`   唯一路径数量: ${uniquePaths.length}`);
  console.log(`   涉及文件数量: ${Object.keys(frontendFileMap).length}`);
  if (backendRoutes.length > 0) {
    console.log(`   后端路由总数: ${backendRoutes.length}`);
  }
  console.log('');

  // 5. 建议
  log('blue', '💡 建议:');
  console.log('   1. 定期运行此脚本以检测 API 一致性');
  console.log('   2. 新增 API 时同步更新前后端');
  console.log('   3. 使用 apiClient 统一管理 API 调用');
  console.log('   4. 在 CI/CD 中集成此检查');
  console.log('');
}

main().catch(console.error);
