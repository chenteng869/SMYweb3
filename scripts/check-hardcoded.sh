#!/bin/bash
# 硬编码 IP/地址检测脚本
# 用法: bash scripts/check-hardcoded.sh [--admin] [--h5]
# 功能: 扫描前端代码中的硬编码 IP 地址、localhost 端口等

set -e

PROJECT_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ADMIN_WEB="$PROJECT_ROOT/apps/admin-web/src"
H5_APP="$PROJECT_ROOT/apps/h5-app/src"

# 颜色定义
RED='\033[0;31m'
YELLOW='\033[1;33m'
GREEN='\033[0;32m'
NC='\033[0m' # No Color

# 检测模式
CHECK_ADMIN=false
CHECK_H5=false

for arg in "$@"; do
  case $arg in
    --admin) CHECK_ADMIN=true ;;
    --h5) CHECK_H5=true ;;
    *) echo "未知参数: $arg"; exit 1 ;;
  esac
done

# 默认检查所有
if [ "$CHECK_ADMIN" = false ] && [ "$H5_APP" = false ]; then
  CHECK_ADMIN=true
  CHECK_H5=true
fi

echo "=========================================="
echo "  硬编码 IP/地址检测工具"
echo "  SMYweb3.0 - Phase 8 前端真实化"
echo "=========================================="
echo ""

# 定义要检测的模式
PATTERNS=(
  '192\.168\.'
  '127\.0\.0\.1'
  '10\.\d{1,3}\.\d{1,3}\.\d{1,3}'
  '172\.(1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}'
  'localhost:[0-9]+'
  'http://[^"]*localhost'
  'https://[^"]*localhost'
)

ISSUES_FOUND=0

check_directory() {
  local dir=$1
  local name=$2

  if [ ! -d "$dir" ]; then
    echo -e "${YELLOW}⚠ 跳过: $name 目录不存在 ($dir)${NC}"
    return
  fi

  echo -e "${GREEN}📂 检查: $name${NC}"
  echo "   路径: $dir"
  echo ""

  for pattern in "${PATTERNS[@]}"; do
    # 使用 grep 搜索（排除 node_modules、.git 等）
    local results
    results=$(grep -rn --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" \
      --exclude-dir=node_modules --exclude-dir=.git \
      "$pattern" "$dir" 2>/dev/null || true)

    if [ -n "$results" ]; then
      echo -e "${RED}❌ 发现硬编码模式: $pattern${NC}"
      echo "$results" | while IFS= read -r line; do
        echo "   → $line"
      done
      echo ""
      ISSUES_FOUND=$((ISSUES_FOUND + 1))
    fi
  done

  # 检测 fetch 直接调用（非 apiClient）
  local fetch_calls
  fetch_calls=$(grep -rn --include="*.ts" --include="*.tsx" --include="*.js" --include="*.jsx" \
    --exclude-dir=node_modules --exclude-dir=.git \
    "fetch(['\"]\/api\/" "$dir" 2>/dev/null || true)

  if [ -n "$fetch_calls" ]; then
    echo -e "${YELLOW}⚠️ 发现直接 fetch('/api/...') 调用（建议使用 apiClient）${NC}"
    echo "$fetch_calls" | while IFS= read -r line; do
      echo "   → $line"
    done
    echo ""
  fi
}

# 执行检查
if [ "$CHECK_ADMIN" = true ]; then
  check_directory "$ADMIN_WEB" "Admin Web"
fi

if [ "$CHECK_H5" = true ]; then
  check_directory "$H5_APP" "H5 App"
fi

# 输出总结
echo "=========================================="
if [ $ISSUES_FOUND -eq 0 ]; then
  echo -e "${GREEN}✅ 未发现硬编码问题！${NC}"
else
  echo -e "${RED}❌ 发现 $ISSUES_FOUND 类潜在问题${NC}"
  echo ""
  echo "建议操作:"
  echo "  1. 将硬编码 IP 替换为 \${import.meta.env.VITE_API_BASE}"
  echo "  2. 将直接 fetch 调用替换为 apiClient.get/post/put/delete"
  echo "  3. 在 .env / .env.production 中配置正确的 API 地址"
fi
echo "=========================================="

exit $ISSUES_FOUND
