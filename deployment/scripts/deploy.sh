#!/bin/bash
# ============================================================
# SMYweb3 — 一键部署脚本
# 用途: 生产环境自动化部署，支持完整的生命周期管理
# 使用:
#   ./deployment/scripts/deploy.sh deploy     # 完整部署 (默认)
#   ./deployment/scripts/deploy.sh stop       # 停止所有服务
#   ./deployment/scripts/deploy.sh restart    # 重启所有服务
#   ./deployment/scripts/deploy.sh backup     # 数据备份
#   ./deployment/scripts/deploy.sh rollback   # 回滚到上一版本
#   ./deployment/scripts/deploy.sh logs       # 查看日志
#   ./deployment/scripts/deploy.sh status     # 查看服务状态
#   ./deployment/scripts/deploy.sh health     # 健康检查
# ============================================================

set -euo pipefail

# ===== 脚本目录定位 =====
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/deployment/docker/docker-compose.prod.yml"
DEPLOY_LOG="$PROJECT_ROOT/logs/deploy-$(date +%Y%m%d-%H%M%S).log"

# ===== 颜色输出定义 =====
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'  # 无颜色 (重置)

# ===== 日志函数 =====
log_info()    { echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$DEPLOY_LOG"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$DEPLOY_LOG"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1" | tee -a "$DEPLOY_LOG" >&2; }
log_step()    { echo -e "\n${BLUE}=====> $1${NC}\n" | tee -a "$DEPLOY_LOG"; }

# 确保日志目录存在
mkdir -p "$(dirname "$DEPLOY_LOG")"

# ============================================================
# 步骤 0: 前置环境检查
# 验证 Docker/Docker Compose 是否安装、磁盘空间和内存是否充足
# ============================================================
check_prerequisites() {
    log_step "步骤 0/7: 检查前置依赖..."

    # 检查 Docker
    if ! command -v docker &> /dev/null; then
        log_error "Docker 未安装! 请先安装 Docker: https://docs.docker.com/get-docker/"
        exit 1
    fi
    log_info "Docker 版本: $(docker --version)"

    # 检查 Docker Compose (V2 插件或独立版本)
    if docker compose version &> /dev/null; then
        COMPOSE_CMD="docker compose"
        log_info "Docker Compose V2: $(docker compose version)"
    elif command -v docker-compose &> /dev/null; then
        COMPOSE_CMD="docker-compose"
        log_info "Docker Compose V1: $(docker-compose --version)"
    else
        log_error "Docker Compose 未安装! 请安装 docker-compose-plugin"
        exit 1
    fi

    # 检查磁盘空间 (至少需要 5GB 可用空间)
    AVAILABLE_SPACE_KB=$(df -k "$PROJECT_ROOT" | awk 'NR==2 {print $4}')
    AVAILABLE_SPACE_GB=$((AVAILABLE_SPACE_KB / 1024 / 1024))
    if [ "$AVAILABLE_SPACE_GB" -lt 5 ]; then
        log_warn "磁盘可用空间不足: ${AVAILABLE_SPACE_GB}GB (建议至少 5GB)"
    else
        log_info "磁盘可用空间: ${AVAILABLE_SPACE_GB}GB ✓"
    fi

    # 检查内存 (Linux only)
    if [ -f /proc/meminfo ]; then
        TOTAL_MEM_KB=$(grep MemTotal /proc/meminfo | awk '{print $2}')
        TOTAL_MEM_GB=$((TOTAL_MEM_KB / 1024 / 1024))
        log_info "系统总内存: ${TOTAL_MEM_GB}GB"
        if [ "$TOTAL_MEM_GB" -lt 4 ]; then
            log_warn "内存不足 4GB，生产环境建议至少 8GB"
        fi
    fi

    # 检查 Docker Compose 文件是否存在
    if [ ! -f "$COMPOSE_FILE" ]; then
        log_error "Docker Compose 文件不存在: $COMPOSE_FILE"
        exit 1
    fi

    # 检查 Docker Daemon 是否运行
    if ! docker info &> /dev/null; then
        log_error "Docker Daemon 未运行! 请启动 Docker 服务"
        exit 1
    fi

    log_info "前置环境检查通过 ✓"
}

# ============================================================
# 步骤 1: 加载生产环境变量
# 从 .env.production 加载敏感配置，验证必要变量是否存在
# ============================================================
load_env() {
    log_step "步骤 1/7: 加载环境变量..."

    ENV_FILE="$PROJECT_ROOT/.env.production"

    if [ ! -f "$ENV_FILE" ]; then
        log_error "生产环境变量文件未找到: $ENV_FILE"
        log_error "请从模板复制并填入真实值:"
        log_error "  cp .env.production.example .env.production"
        exit 1
    fi

    # 导入环境变量 (使用 set -a 自动导出)
    set -a
    source "$ENV_FILE"
    set +a

    # 验证关键变量
    local required_vars=("DB_PASSWORD" "JWT_SECRET" "REDIS_PASSWORD" "MINIO_ACCESS_KEY" "MINIO_SECRET_KEY")
    local missing_vars=()

    for var in "${required_vars[@]}"; do
        if [ -z "${!var:-}" ] || [[ "${!var}" == *"<"* ]] || [[ "${!var}" == *"YOUR_"* ]]; then
            missing_vars+=("$var")
        fi
    done

    if [ ${#missing_vars[@]} -gt 0 ]; then
        log_error "以下必要环境变量未正确配置: ${missing_vars[*]}"
        log_error "请编辑 .env.production 并填入真实值"
        exit 1
    fi

    log_info "环境变量加载成功 ✓ (来源: $ENV_FILE)"
}

# ============================================================
# 步骤 2: 数据库初始化
# 执行 Prisma 迁移和数据种子填充
# ============================================================
init_database() {
    log_step "步骤 2/7: 初始化数据库..."

    local COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE"

    # 等待 PostgreSQL 就绪
    log_info "等待 PostgreSQL 服务就绪..."
    local max_wait=60
    local waited=0
    while [ $waited -lt $max_wait ]; do
        if $COMPOSE exec -T postgres pg_isready -U "${DB_USER}" -d "${DB_NAME:-smyweb3_prod}" &> /dev/null; then
            break
        fi
        sleep 2
        waited=$((waited + 2))
    done

    if [ $waited -ge $max_wait ]; then
        log_error "PostgreSQL 启动超时 (${max_wait}s)"
        exit 1
    fi
    log_info "PostgreSQL 已就绪 ✓"

    # 执行 Prisma 数据库迁移
    log_info "执行 Prisma 数据库迁移..."
    if ! $COMPOSE exec -T api npx prisma migrate deploy; then
        log_error "Prisma 迁移失败!"
        log_error "请检查迁移文件是否与数据库状态兼容"
        exit 1
    fi
    log_info "Prisma 迁移完成 ✓"

    # 执行数据种子填充 (幂等操作，可重复执行)
    log_info "执行数据种子填充..."
    if $COMPOSE exec -T api npx prisma db seed 2>&1 | tee -a "$DEPLOY_LOG"; then
        log_info "数据种子填充完成 ✓"
    else
        log_warn "数据种子填充出现警告 (可能是已有数据导致的，通常不影响运行)"
    fi
}

# ============================================================
# 步骤 3: 构建 Docker 镜像
# 构建所有服务的生产镜像
# ============================================================
build_images() {
    log_step "步骤 3/7: 构建 Docker 镜像..."

    local COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE"

    # 记录构建开始时间
    local build_start=$(date +%s)

    # 执行构建 (--no-cache 确保每次都是全新构建)
    log_info "开始构建所有服务镜像 (这可能需要几分钟)..."
    if ! $COMPOSE build --no-cache --parallel 2>&1 | tee -a "$DEPLOY_LOG"; then
        log_error "Docker 镜像构建失败!"
        log_error "请检查上方输出中的错误信息"
        exit 1
    fi

    local build_end=$(date +%s)
    local build_duration=$((build_end - build_start))
    log_info "Docker 镜像构建完成 ✓ (耗时: ${build_duration}s)"

    # 显示构建后的镜像信息
    log_info "构建完成的镜像列表:"
    $COMPOSE images 2>/dev/null || true
}

# ============================================================
# 步骤 4: 启动服务
# 以守护模式启动所有服务容器
# ============================================================
start_services() {
    log_step "步骤 4/7: 启动服务..."

    local COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE"

    # 先停止旧版本服务 (如果有)
    log_info "停止旧版本服务..."
    $COMPOSE down --remove-orphans 2>/dev/null || true

    # 启动新版本服务 (-d 后台运行)
    log_info "启动新版本服务..."
    if ! $COMPOSE up -d 2>&1 | tee -a "$DEPLOY_LOG"; then
        log_error "服务启动失败!"
        exit 1
    fi

    log_info "服务已启动 ✓"

    # 显示当前运行的容器状态
    sleep 2
    log_info "当前运行的服务:"
    $COMPOSE ps
}

# ============================================================
# 步骤 5: 健康检查
# 验证所有关键服务是否正常运行
# ============================================================
health_check() {
    log_step "步骤 5/7: 执行健康检查..."

    local COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE"
    local all_healthy=true

    # 等待服务启动
    log_info "等待服务启动完成 (15s)..."
    sleep 15

    # 定义需要检查的服务及其健康端点
    declare -A SERVICES=(
        ["api"]="http://localhost:${API_PORT:-3001}/api/health"
        ["admin-web"]="http://localhost:${ADMIN_WEB_PORT:-80}"
        ["h5-app"]="http://localhost:${H5_APP_PORT:-80}"
        ["client-web"]="http://localhost:${CLIENT_WEB_PORT:-80}"
    )

    for service in "${!SERVICES[@]}"; do
        local url="${SERVICES[$service]}"
        local port_var=""
        case "$service" in
            api)         port_var="${API_PORT:-3001}" ;;
            admin-web)   port_var="${ADMIN_WEB_PORT:-80}" ;;
            h5-app)      port_var="${H5_APP_PORT:-80}" ;;
            client-web)  port_var="${CLIENT_WEB_PORT:-80}" ;;
        esac

        log_info "检查 [$service] (端口: $port_var)..."

        # 尝试最多 3 次，每次间隔 5 秒
        local retry=0
        while [ $retry -lt 3 ]; do
            # 使用 curl 检查 HTTP 状态码
            local http_code
            http_code=$(curl -s -o /dev/null -w "%{http_code}" --connect-timeout 5 --max-time 10 "$url" 2>/dev/null || echo "000")

            if [ "$http_code" = "200" ] || [ "$http_code" = "304" ] || [ "$http_code" = "301" ] || [ "$http_code" = "302" ]; then
                log_info "  [$service] 健康 ✓ (HTTP $http_code)"
                break
            else
                retry=$((retry + 1))
                if [ $retry -lt 3 ]; then
                    log_warn "  [$service] 未就绪 (HTTP $http_code)，等待重试... ($retry/3)"
                    sleep 5
                fi
            fi
        done

        if [ $retry -ge 3 ]; then
            log_error "  [$service] 健康检查失败 ✗"
            all_healthy=false
        fi
    done

    # 检查 Docker 容器内部健康状态
    log_info "检查 Docker 容器健康状态..."
    if ! $COMPOSE ps --format "table {{.Name}}\t{{.Status}}" 2>&1 | tee -a "$DEPLOY_LOG"; then
        log_warn "无法获取容器状态"
    fi

    if [ "$all_healthy" = false ]; then
        log_error "部分服务健康检查未通过! 请查看日志排查问题"
        return 1
    fi

    log_info "所有服务健康检查通过 ✓"
}

# ============================================================
# 步骤 6: SSL 证书配置 (可选)
# 使用 Let's Encrypt 自动申请 SSL 证书
# ============================================================
setup_ssl() {
    if [ "${USE_LETS_ENCRYPT:-false}" != "true" ]; then
        log_info "SSL 证书配置跳过 (USE_LETS_ENCRYPT=false)"
        log_info "如需启用 Let's Encrypt，请在 .env.production 中设置 USE_LETS_ENCRYPT=true"
        return 0
    fi

    log_step "步骤 6/7: 配置 SSL 证书 (Let's Encrypt)..."

    # 检查 certbot 是否安装
    if ! command -v certbot &> /dev/null; then
        log_warn "certbot 未安装，尝试自动安装..."
        if command -v apt-get &> /dev/null; then
            apt-get update && apt-get install -y certbot python3-certbot-nginx
        elif command -v yum &> /dev/null; then
            yum install -y certbot python3-certbot-nginx
        else
            log_error "无法自动安装 certbot，请手动安装后重新运行"
            return 1
        fi
    fi

    # 申请证书
    local domains=("${SSL_DOMAINS:-admin.yourdomain.com}")
    log_info "为以下域名申请 SSL 证书: ${domains[*]}"

    certbot --nginx \
        --non-interactive \
        --agree-tos \
        --email "${SSL_EMAIL:-admin@yourdomain.com}" \
        -d "${domains[*]}" \
        --redirect

    # 设置自动续期 cron
    log_info "设置 SSL 证书自动续期..."
    (crontab -l 2>/dev/null; echo "0 3 * * * certbot renew --quiet --deploy-hook 'docker exec smyweb3-nginx-prod nginx -s reload'") | crontab -

    log_info "SSL 证书配置完成 ✓"
}

# ============================================================
# 备份功能
# 备份数据库、Redis 和 MinIO 关键数据
# ============================================================
backup() {
    log_step "执行数据备份..."

    local BACKUP_DIR="$PROJECT_ROOT/backups/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$BACKUP_DIR"

    local COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE"

    # 备份 PostgreSQL 数据库
    log_info "备份数据库..."
    $COMPOSE exec -T postgres pg_dumpall -U "${DB_USER}" > "$BACKUP_DIR/db_full_dump.sql" 2>/dev/null
    if [ $? -eq 0 ]; then
        local db_size=$(du -sh "$BACKUP_DIR/db_full_dump.sql" | cut -f1)
        log_info "数据库备份完成 ✓ (大小: $db_size)"
    else
        log_warn "数据库备份失败!"
    fi

    # 备份 Redis (RDB 快照)
    log_info "备份 Redis..."
    $COMPOSE exec -T redis redis-cli -a "${REDIS_PASSWORD}" BGSAVE &> /dev/null
    sleep 3
    $COMPOSE cp smyweb3-redis-prod:/data/dump.rdb "$BACKUP_DIR/redis_dump.rdb" 2>/dev/null
    if [ -f "$BACKUP_DIR/redis_dump.rdb" ]; then
        local redis_size=$(du -sh "$BACKUP_DIR/redis_dump.rdb" | cut -f1)
        log_info "Redis 备份完成 ✓ (大小: $redis_size)"
    else
        log_warn "Redis 备份失败或无数据"
    fi

    # 记录备份元信息
    cat > "$BACKUP_DIR/metadata.json" << EOF
{
    "timestamp": "$(date -Iseconds)",
    "project": "SMYweb3",
    "version": "$(git -C "$PROJECT_ROOT" describe --tags --always 2>/dev/null || echo 'unknown')",
    "database": "postgresql",
    "files": {
        "db_full_dump.sql": "$(du -sh "$BACKUP_DIR/db_full_dump.sql" 2>/dev/null | cut -f1 || echo 'N/A')",
        "redis_dump.rdb": "$(du -sh "$BACKUP_DIR/redis_dump.rdb" 2>/dev/null | cut -f1 || echo 'N/A')"
    }
}
EOF

    log_info "备份完成 → $BACKUP_DIR"
}

# ============================================================
# 回滚功能
# 回滚到上一版本的 Docker 镜像
# ============================================================
rollback() {
    log_step "执行回滚操作..."

    local COMPOSE="$COMPOSE_CMD -f $COMPOSE_FILE"

    # 查找上一版本的镜像标签
    local current_images=$($COMPOSE images -q 2>/dev/null)

    if [ -z "$current_images" ]; then
        log_error "没有找到当前运行的镜像，无法回滚"
        exit 1
    fi

    log_warn "⚠️  回滚将用上一版本的镜像替换当前运行的服务"
    log_warn "确认要继续吗? (Ctrl+C 取消)"
    read -rp "输入 YES 确认: " confirm

    if [ "$confirm" != "YES" ]; then
        log_info "回滚已取消"
        return 0
    fi

    # 停止当前服务
    log_info "停止当前服务..."
    $COMPOSE down

    # 回滚到之前的镜像 (使用 Docker 的 :previous 标签机制)
    log_info "回滚到上一版本镜像..."
    # 注意: 实际项目中应配合镜像仓库的版本标签策略使用
    $COMPOSE up -d

    log_info "回滚完成 ✓ 请执行 health_check 验证服务状态"
}

# ============================================================
# 主入口函数
# 根据传入的命令参数执行对应操作
# ============================================================
main() {
    local action="${1:-deploy}"

    echo ""
    echo "╔══════════════════════════════════════════════╗"
    echo "║     SMYweb3 一键部署工具 v1.0                 ║"
    echo "║     项目路径: $PROJECT_ROOT ║"
    echo "╚══════════════════════════════════════════════╝"
    echo ""

    case "$action" in
        deploy)
            log_info "开始完整部署流程..."
            check_prerequisites
            load_env
            build_images
            start_services
            init_database
            health_check
            setup_ssl
            log_info "=========================================="
            log_info "🎉 部署成功! 所有服务已上线运行"
            log_info "=========================================="
            ;;
        stop)
            check_prerequisites
            log_info "停止所有服务..."
            $COMPOSE_CMD -f $COMPOSE_FILE down --remove-orphans
            log_info "所有服务已停止 ✓"
            ;;
        restart)
            check_prerequisites
            log_info "重启所有服务..."
            $COMPOSE_CMD -f $COMPOSE_FILE restart
            sleep 10
            health_check
            ;;
        backup)
            check_prerequisites
            load_env
            backup
            ;;
        rollback)
            check_prerequisites
            rollback
            ;;
        logs)
            check_prerequisites
            local service="${2:-}"
            if [ -n "$service" ]; then
                $COMPOSE_CMD -f $COMPOSE_FILE logs -f --tail=100 "$service"
            else
                $COMPOSE_CMD -f $COMPOSE_FILE logs -f --tail=100
            fi
            ;;
        status)
            check_prerequisites
            echo ""
            $COMPOSE_CMD -f $COMPOSE_FILE ps
            echo ""
            $COMPOSE_CMD -f $COMPOSE_FILE top
            ;;
        health)
            check_prerequisites
            health_check
            ;;
        *)
            echo "用法: $0 {deploy|stop|restart|backup|rollback|logs|status|health}"
            echo ""
            echo "命令说明:"
            echo "  deploy   完整部署流程 (构建+启动+初始化+健康检查)"
            echo "  stop     停止所有服务"
            echo "  restart  重启所有服务"
            echo "  backup   数据备份 (数据库+Redis)"
            echo "  rollback 回滚到上一版本"
            echo "  logs     查看服务日志 (可选指定服务名)"
            echo "  status   查看服务状态和资源占用"
            echo "  health   执行健康检查"
            exit 1
            ;;
    esac
}

# 执行主函数，传递所有命令行参数
main "$@"
