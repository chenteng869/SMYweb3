#!/bin/bash
# ============================================================
# SMYweb3 — 自动备份脚本
# 用途: 定期备份 PostgreSQL + Redis + MinIO 元数据
# 支持定时任务 (cron) 和手动触发两种模式
# 使用: ./deployment/scripts/backup.sh [--full]
# 定时任务示例: 0 2 * * * /path/to/backup.sh >> /var/log/smyweb3-backup.log 2>&1
# ============================================================

set -euo pipefail

# ===== 配置 =====
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/deployment/docker/docker-compose.prod.yml"
COMPOSE="docker compose -f $COMPOSE_FILE"

# 备份存储路径
BACKUP_BASE_DIR="${BACKUP_DIR:-$PROJECT_ROOT/backups}"

# 备份保留天数
RETENTION_DAYS=${BACKUP_RETENTION_DAYS:-14}

# ===== 颜色输出 =====
GREEN='\033[0;32m'; RED='\033[0;31m'; YELLOW='\033[1;33m'; BLUE='\033[0;34m'; NC='\033[0m'
log_info()  { echo -e "${GREEN}[INFO]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"; }
log_warn()  { echo -e "${YELLOW}[WARN]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"; }
log_error() { echo -e "${RED}[ERROR]${NC} $(date '+%Y-%m-%d %H:%M:%S') $1"; }

# 解析参数
FULL_BACKUP=false
while [[ $# -gt 0 ]]; do
    case $1 in
        --full) FULL_BACKUP=true; shift ;;
        *)      log_error "未知参数: $1"; exit 1 ;;
    esac
done

# ===== 创建本次备份目录 =====
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_DIR="$BACKUP_BASE_DIR/$TIMESTAMP"
mkdir -p "$BACKUP_DIR"

log_info "=========================================="
log_info "SMYweb3 数据备份开始"
log_info "备份目标: $BACKUP_DIR"
log_info "=========================================="

# ===== 加载环境变量 =====
if [ -f "$PROJECT_ROOT/.env.production" ]; then
    set -a; source "$PROJECT_ROOT/.env.production"; set +a
else
    log_error ".env.production 不存在!"
    exit 1
fi

START_TIME=$(date +%s)

# ============================================================
# 1. PostgreSQL 数据库备份
# 使用 pg_dumpall 进行全量逻辑备份
# ============================================================
backup_postgres() {
    log_info "[1/4] 备份 PostgreSQL 数据库..."

    local dump_file="$BACKUP_DIR/postgres_full_$(date +%Y%m%d_%H%M%S).sql.gz"

    # 执行数据库转储并通过 gzip 压缩
    if $COMPOSE exec -T postgres pg_dumpall -U "${DB_USER}" | gzip > "$dump_file"; then
        local size=$(du -sh "$dump_file" | cut -f1)
        log_info "  PostgreSQL 备份完成 ✓ (大小: $size, 路径: $dump_file)"
    else
        log_error "  PostgreSQL 备份失败!"
        rm -f "$dump_file"
        return 1
    fi
}

# ============================================================
# 2. Redis 数据备份
# 触发 BGSAVE 并复制 RDB 快照文件
# ============================================================
backup_redis() {
    log_info "[2/4] 备份 Redis 缓存..."

    # 触发后台保存
    $COMPOSE exec -T redis redis-cli -a "${REDIS_PASSWORD}" BGSAVE 2>/dev/null || true

    # 等待 BGSAVE 完成
    local wait_sec=0
    while [ $wait_sec -lt 30 ]; do
        local persist_status
        persist_status=$($COMPOSE exec -T redis redis-cli -a "${REDIS_PASSWORD}" INFO persistence 2>/dev/null | grep "rdb_bgsave_in_progress" | cut -d: -f2 | tr -d '\r')

        if [ "$persist_status" = "0" ]; then
            break
        fi
        sleep 2
        wait_sec=$((wait_sec + 2))
    done

    # 从容器内复制 RDB 文件
    local rdb_dest="$BACKUP_DIR/redis_dump_$(date +%Y%m%d_%H%M%S).rdb"

    if $COMPOSE cp smyweb3-redis-prod:/data/dump.rdb "$rdb_dest" 2>/dev/null; then
        local size=$(du -sh "$rdb_dest" 2>/dev/null | cut -f1 || echo "0B")
        log_info "  Redis 备份完成 ✓ (大小: $size, 路径: $rdb_dest)"
    else
        log_warn "  Redis 备份失败或无数据 (首次运行可能无 RDB 文件)"
    fi
}

# ============================================================
# 3. MinIO 元数据备份 (仅 full 模式)
# 复制 MinIO 的配置和桶元数据
# ============================================================
backup_minio() {
    if [ "$FULL_BACKUP" != "true" ]; then
        log_info "[3/4] MinIO 备份跳过 (非 full 模式，使用 --full 启用)"
        return 0
    fi

    log_info "[3/4] 备份 MinIO 对象存储元数据..."

    local minio_backup_dir="$BACKUP_DIR/minio_meta"
    mkdir -p "$minio_backup_dir"

    # 复制 MinIO 配置
    $COMPOSE cp smyweb3-minio-prod:/root/.minio "$minio_backup_dir/config" 2>/dev/null || true

    # 使用 mc 工具列出所有桶信息 (如果 mc 可用)
    if command -v mc &>/dev/null; then
        mc alias set smyweb3-backup http://localhost:9000 "${MINIO_ACCESS_KEY}" "${MINIO_SECRET_KEY}" 2>/dev/null || true
        mc ls smyweb3-backup/ --recursive > "$minio_backup_dir/bucket_list.txt" 2>/dev/null || true
    fi

    local size=$(du -sh "$minio_backup_dir" 2>/dev/null | cut -f1 || echo "0B")
    log_info "  MinIO 元数据备份完成 ✓ (大小: $size)"
}

# ============================================================
# 4. 当前运行状态快照
# 记录备份时的系统和服务状态
# ============================================================
backup_state_snapshot() {
    log_info "[4/4] 保存系统状态快照..."

    local snapshot_file="$BACKUP_DIR/state_snapshot.txt"

    {
        echo "=== SMYweb3 备份状态快照 ==="
        echo "备份时间: $(date -Iseconds)"
        echo "备份类型: $([ "$FULL_BACKUP" = true ] && echo '完整备份' || echo '标准备份')"
        echo "Git 提交: $(git -C "$PROJECT_ROOT" rev-parse HEAD 2>/dev/null || echo 'N/A')"
        echo "Git 分支: $(git -C "$PROJECT_ROOT" branch --show-current 2>/dev/null || echo 'N/A')"
        echo "Git 标签: $(git -C "$PROJECT_ROOT" describe --tags 2>/dev/null || echo 'N/A')"
        echo ""
        echo "--- Docker 容器状态 ---"
        $COMPOSE ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null || echo "无法获取"
        echo ""
        echo "--- 磁盘使用 ---"
        df -h "$PROJECT_ROOT" 2>/dev/null || echo "N/A"
        echo ""
        echo "--- 备份文件清单 ---"
        ls -lh "$BACKUP_DIR/" 2>/dev/null || echo "N/A"
    } > "$snapshot_file"

    log_info "  状态快照已保存 ✓"
}

# ============================================================
# 清理过期备份
# 删除超过保留天数的旧备份
# ============================================================
cleanup_old_backups() {
    log_info "清理超过 ${RETENTION_DAYS} 天的旧备份..."

    local deleted_count=0
    if [ -d "$BACKUP_BASE_DIR" ]; then
        # 查找并删除旧备份目录
        while IFS= read -r old_backup; do
            rm -rf "$old_backup"
            deleted_count=$((deleted_count + 1))
            log_info "  已删除: $old_backup"
        done < <(find "$BACKUP_BASE_DIR" -maxdepth 1 -type d -mtime +$RETENTION_DAYS ! -path "$BACKUP_BASE_DIR" 2>/dev/null)
    fi

    log_info "清理完成 (删除了 $deleted_count 个旧备份)"
}

# ============================================================
# 通知 (钉钉 Webhook / Slack)
# ============================================================
send_notification() {
    local status=$1  # success | failure
    local message=""

    if [ "$status" = "success" ]; then
        END_TIME=$(date +%s)
        DURATION=$((END_TIME - START_TIME))
        message="✅ **SMYweb3 数据备份成功**\n\n时间: $(date '+%Y-%m-%d %H:%M:%S')\n耗时: ${DURATION}s\n位置: $BACKUP_DIR\n类型: $([ "$FULL_BACKUP" = true ] && echo '完整' || echo '标准')"
    else
        message="❌ **SMYweb3 数据备份失败**\n\n时间: $(date '+%Y-%m-%d %H:%M:%S')\n请检查服务器日志!"
    fi

    # 钉钉通知
    if [ -n "${DINGTALK_WEBHOOK_URL:-}" ] && [ "${DINGTALK_WEBHOOK_URL}" != "DEV_TOKEN" ]; then
        curl -s -X POST "$DINGTALK_WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{\"msgtype\":\"text\",\"text\":{\"content\":\"$message\"}}" \
            >/dev/null 2>&1 || true
    fi
}

# ============================================================
# 主流程
# ============================================================
main() {
    local exit_code=0

    # 执行各项备份 (任一失败不影响其他项)
    backup_postgres    || exit_code=1
    backup_redis       || true  # Redis 失败不阻断
    backup_minio       || true
    backup_state_snapshot || true

    # 清理旧备份
    cleanup_old_backups

    # 统计备份结果
    local total_size
    total_size=$(du -sh "$BACKUP_DIR" 2>/dev/null | cut -f1)

    END_TIME=$(date +%s)
    DURATION=$((END_TIME - START_TIME))

    log_info "=========================================="
    if [ $exit_code -eq 0 ]; then
        log_info "备份完成 ✓ 总大小: $total_size 耗时: ${DURATION}s"
        send_notification "success"
    else
        log_error "备份部分失败 ✗ 请检查上方日志"
        send_notification "failure"
    fi
    log_info "=========================================="

    exit $exit_code
}

main
