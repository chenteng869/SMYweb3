#!/bin/bash
# ============================================================
# SMYweb3 — 数据库初始化脚本
# 用途: 执行 Prisma 迁移 + 种子数据填充
# 可独立调用也可被 deploy.sh 内部调用
# 使用: ./deployment/scripts/init-db.sh [--seed-only] [--reset]
# ============================================================

set -euo pipefail

# ===== 配置 =====
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_ROOT/../.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/deployment/docker/docker-compose.prod.yml"
COMPOSE="docker compose -f $COMPOSE_FILE"

# ===== 颜色输出 =====
GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; NC='\033[0m'
log_info()  { echo -e "${GREEN}[INFO]${NC} $1"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $1"; }

# 解析命令行参数
SEED_ONLY=false
RESET_DB=false
while [[ $# -gt 0 ]]; do
    case $1 in
        --seed-only)  SEED_ONLY=true; shift ;;
        --reset)      RESET_DB=true; shift ;;
        *)            log_error "未知参数: $1"; exit 1 ;;
    esac
done

# ===== 加载环境变量 =====
if [ -f "$PROJECT_ROOT/.env.production" ]; then
    set -a; source "$PROJECT_ROOT/.env.production"; set +a
else
    log_error ".env.production 不存在!"
    exit 1
fi

# ============================================================
# 等待数据库就绪
# ============================================================
wait_for_db() {
    log_info "等待 PostgreSQL 就绪..."
    local max_attempts=30
    local attempt=0

    while [ $attempt -lt $max_attempts ]; do
        if $COMPOSE exec -T postgres pg_isready -U "${DB_USER}" -d "${DB_NAME:-smyweb3_prod}" &>/dev/null; then
            log_info "PostgreSQL 已就绪 ✓"
            return 0
        fi
        attempt=$((attempt + 1))
        sleep 2
    done

    log_error "PostgreSQL 启动超时!"
    return 1
}

# ============================================================
# 数据库重置 (危险操作!)
# ============================================================
reset_database() {
    log_warn "⚠️  即将清空所有数据并重建数据库结构!"
    log_warn "此操作不可逆，生产环境慎用!"

    # 二次确认
    read -rp "输入 DANGER 确认重置: " confirm
    if [ "$confirm" != "DANGER" ]; then
        log_info "操作已取消"
        exit 0
    fi

    log_info "执行数据库重置..."
    $COMPOSE exec -T api npx prisma migrate reset --force
    log_info "数据库重置完成 ✓"
}

# ============================================================
# Prisma 迁移
# ============================================================
run_migrations() {
    log_info "执行 Prisma 数据库迁移..."

    # 显示待执行的迁移
    log_info "待执行的迁移:"
    $COMPOSE exec -T api npx prisma migrate status 2>/dev/null || true

    # 执行迁移
    if $COMPOSE exec -T api npx prisma migrate deploy; then
        log_info "Prisma 迁移执行完成 ✓"
    else
        log_error "Prisma 迁移失败!"
        log_error "可能的原因:"
        log_error "  1. 迁移文件与数据库当前状态不兼容"
        log_error "  2. 数据库连接问题"
        log_error "  3. 迁移 SQL 语法错误"
        exit 1
    fi

    # 生成 Prisma Client (确保与最新 schema 同步)
    log_info "重新生成 Prisma Client..."
    $COMPOSE exec -T api npx prisma generate
}

# ============================================================
# 种子数据填充
# ============================================================
run_seed() {
    log_info "执行种子数据填充..."

    if $COMPOSE exec -T api npx prisma db seed; then
        log_info "种子数据填充完成 ✓"
    else
        # 种子脚本可能因唯一约束冲突而报错（幂等问题）
        log_warn "种子数据填充出现警告 (通常是已有数据导致的重复键冲突)"
        log_warn "这不影响正常使用，但请检查是否需要更新种子逻辑"
    fi
}

# ============================================================
# 验证数据库连接
# ============================================================
verify_database() {
    log_info "验证数据库连接..."

    # 通过 API 的健康检查间接验证数据库连通性
    local max_retries=5
    local retry=0

    while [ $retry -lt $max_retries ]; do
        local http_code
        http_code=$($COMPOSE exec -T api curl -sf -o /dev/null -w "%{http_code}" http://localhost:3001/api/health 2>/dev/null || echo "000")

        if [ "$http_code" = "200" ]; then
            log_info "数据库连接验证通过 ✓"
            return 0
        fi

        retry=$((retry + 1))
        log_warn "验证失败 (HTTP $http_code)，重试中... ($retry/$max_retries)"
        sleep 3
    done

    log_error "数据库连接验证失败!"
    return 1
}

# ============================================================
# 主流程
# ============================================================
main() {
    echo "=========================================="
    echo "  SMYweb3 数据库初始化工具"
    echo "=========================================="
    echo ""

    # 检查 Docker Compose 服务状态
    if ! $COMPOSE ps postgres &>/dev/null; then
        log_error "PostgreSQL 服务未运行! 请先启动: docker compose up -d postgres"
        exit 1
    fi

    wait_for_db

    if [ "$RESET_DB" = true ]; then
        reset_database
    fi

    if [ "$SEED_ONLY" = false ]; then
        run_migrations
    fi

    run_seed
    verify_database

    echo ""
    log_info "=========================================="
    log_info "数据库初始化全部完成 🎉"
    log_info "=========================================="
}

main
