#!/bin/bash
# ============================================================
# SMYweb3 — 健康检查脚本
# 用途: 全面检测所有服务的运行状态和健康程度
# 支持: 手动执行 / CI/CD Pipeline / Cron 监控
# 使用: ./deployment/scripts/health-check.sh [--verbose] [--json]
# 退出码: 0=全部健康, 1=有警告, 2=有错误
# ============================================================

set -euo pipefail

# ===== 配置 =====
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/deployment/docker/docker-compose.prod.yml"
COMPOSE="docker compose -f $COMPOSE_FILE"

# 输出模式
VERBOSE=false
JSON_OUTPUT=false
while [[ $# -gt 0 ]]; do
    case $1 in
        --verbose|-v) VERBOSE=true; shift ;;
        --json|-j)     JSON_OUTPUT=true; shift ;;
        *)             log_error "未知参数: $1"; exit 2 ;;
    esac
done

# ===== 颜色和状态跟踪 =====
RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; NC='\033[0m'
PASS_COUNT=0; WARN_COUNT=0; FAIL_COUNT=0

# 结果收集数组 (用于 JSON 输出)
declare -a CHECK_RESULTS=()

check_pass() { PASS_COUNT=$((PASS_COUNT + 1)); CHECK_RESULTS+=("{\"name\":\"$1\",\"status\":\"pass\",\"message\":\"$2\"}"); [ "$VERBOSE" = true ] && echo -e "  ${GREEN}✓${NC} $1: $2"; }
check_warn() { WARN_COUNT=$((WARN_COUNT + 1)); CHECK_RESULTS+=("{\"name\":\"$1\",\"status\":\"warn\",\"message\":\"$2\"}"); [ "$VERBOSE" = true ] && echo -e "  ${YELLOW}⚠${NC} $1: $2"; }
check_fail() { FAIL_COUNT=$((FAIL_COUNT + 1)); CHECK_RESULTS+=("{\"name\":\"$1\",\"status\":\"fail\",\"message\":\"$2\"}"); echo -e "  ${RED}✗${NC} $1: $2"; }

# ============================================================
# 1. Docker 基础设施检查
# ============================================================
check_docker() {
    echo -e "\n--- [1/6] Docker 基础设施 ---"

    # Docker Daemon
    if docker info &>/dev/null; then
        check_pass "Docker Daemon" "运行中 ($(docker --version))"
    else
        check_fail "Docker Daemon" "未运行或无权限"
        return 1
    fi

    # Docker Compose 文件
    if [ -f "$COMPOSE_FILE" ]; then
        check_pass "Compose 文件" "存在: $COMPOSE_FILE"
    else
        check_fail "Compose 文件" "缺失: $COMPOSE_FILE"
    fi
}

# ============================================================
# 2. 基础设施服务检查 (PostgreSQL / Redis / MinIO)
# ============================================================
check_infrastructure() {
    echo -e "\n--- [2/6] 基础设施服务 ---"

    # PostgreSQL
    if $COMPOSE ps postgres 2>/dev/null | grep -q "Up"; then
        local pg_health
        pg_health=$($COMPOSE exec -T postgres pg_isready -U "${DB_USER:-smyweb3}" 2>/dev/null || echo "failed")
        if echo "$pg_health" | grep -q "accepting connections"; then
            # 获取数据库连接数
            local conn_count
            conn_count=$($COMPOSE exec -T postgres psql -U "${DB_USER:-smyweb3}" -t -c "SELECT count(*) FROM pg_stat_activity WHERE datname='${DB_NAME:-smyweb3_prod}'" 2>/dev/null | tr -d ' ')
            check_pass "PostgreSQL" "健康 (活跃连接: ${conn_count:-N/A})"
        else
            check_fail "PostgreSQL" "未就绪: $pg_health"
        fi
    else
        check_fail "PostgreSQL" "容器未运行"
    fi

    # Redis
    if $COMPOSE ps redis 2>/dev/null | grep -q "Up"; then
        local redis_ping
        redis_ping=$($COMPOSE exec -T redis redis-cli -a "${REDIS_PASSWORD:-dev}" ping 2>/dev/null || echo "failed")
        if [ "$redis_ping" = "PONG" ]; then
            # 获取内存使用情况
            local redis_memory
            redis_memory=$($COMPOSE exec -T redis redis-cli -a "${REDIS_PASSWORD:-dev}" INFO memory 2>/dev/null | grep used_memory_human | cut -d: -f2 | tr -d '\r')
            check_pass "Redis" "健康 (内存: ${redis_memory:-N/A})"
        else
            check_fail "Redis" "未响应: $redis_ping"
        fi
    else
        check_fail "Redis" "容器未运行"
    fi

    # MinIO
    if $COMPOSE ps minio 2>/dev/null | grep -q "Up"; then
        local minio_status
        minio_status=$(curl -sf -o /dev/null -w "%{http_code}" http://localhost:${MINIO_PORT:-9000}/minio/health/live 2>/dev/null || echo "000")
        if [ "$minio_status" = "200" ]; then
            check_pass "MinIO" "健康 (HTTP $minio_status)"
        else
            check_warn "MinIO" "异常响应 (HTTP $minio_status)"
        fi
    else
        check_warn "MinIO" "容器未运行 (可选服务)"
    fi
}

# ============================================================
# 3. API 服务检查
# ============================================================
check_api() {
    echo -e "\n--- [3/6] API 服务 ---"

    local api_port="${API_PORT:-3001}"
    local api_url="http://localhost:$api_port/api/health"

    if $COMPOSE ps api 2>/dev/null | grep -q "Up"; then
        # HTTP 健康检查
        local http_code response_time
        http_code=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 5 --max-time 15 "$api_url" 2>/dev/null || echo "000")
        response_time=$(curl -sf -o /dev/null -w "%{time_total}" --connect-timeout 5 --max-time 15 "$api_url" 2>/dev/null || echo "N/A")

        if [ "$http_code" = "200" ]; then
            # 检查响应时间
            if (( $(echo "$response_time < 2.0" | bc -l 2>/dev/null || echo "1") )); then
                check_pass "API Health" "HTTP 200 (响应: ${response_time}s)"
            else
                check_warn "API Health" "HTTP 200 但响应较慢: ${response_time}s"
            fi
        else
            check_fail "API Health" "HTTP $http_code"
        fi

        # Prometheus 指标端点检查
        local metrics_code
        metrics_code=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 3 --max-time 5 "http://localhost:9090/metrics" 2>/dev/null || echo "000")
        if [ "$metrics_code" = "200" ]; then
            check_pass "Prometheus Metrics" "HTTP 200"
        else
            check_warn "Prometheus Metrics" "不可达 (HTTP $metrics_code 或端口未暴露)"
        fi
    else
        check_fail "API Service" "容器未运行"
    fi
}

# ============================================================
# 4. 前端服务检查
# ============================================================
check_frontends() {
    echo -e "\n--- [4/6] 前端服务 ---"

    # Admin Web
    if $COMPOSE ps admin-web 2>/dev/null | grep -q "Up"; then
        local code
        code=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 3 --max-time 5 "http://localhost:${ADMIN_WEB_PORT:-5180}/" 2>/dev/null || echo "000")
        if [ "$code" = "200" ] || [ "$code" = "304" ]; then
            check_pass "Admin Web" "HTTP $code"
        else
            check_fail "Admin Web" "HTTP $code"
        fi
    else
        check_fail "Admin Web" "容器未运行"
    fi

    # H5 App
    if $COMPOSE ps h5-app 2>/dev/null | grep -q "Up"; then
        local code
        code=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 3 --max-time 5 "http://localhost:${H5_APP_PORT:-5174}/" 2>/dev/null || echo "000")
        if [ "$code" = "200" ] || [ "$code" = "304" ]; then
            check_pass "H5 App" "HTTP $code"
        else
            check_fail "H5 App" "HTTP $code"
        fi
    else
        check_fail "H5 App" "容器未运行"
    fi

    # Client Web
    if $COMPOSE ps client-web 2>/dev/null | grep -q "Up"; then
        local code
        code=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 3 --max-time 5 "http://localhost:${CLIENT_WEB_PORT:-5190}/" 2>/dev/null || echo "000")
        if [ "$code" = "200" ] || [ "$code" = "304" ]; then
            check_pass "Client Web" "HTTP $code"
        else
            check_fail "Client Web" "HTTP $code"
        fi
    else
        check_fail "Client Web" "容器未运行"
    fi
}

# ============================================================
# 5. Nginx 反向代理检查
# ============================================================
check_nginx() {
    echo -e "\n--- [5/6] Nginx 反向代理 ---"

    if $COMPOSE ps nginx 2>/dev/null | grep -q "Up"; then
        # 检查 80 端口
        local code80
        code80=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 3 --max-time 5 "http://localhost:80/" 2>/dev/null || echo "000")

        # 检查 443 端口 (SSL)
        local code443
        code443=$(curl -sf -o /dev/null -w "%{http_code}" --connect-timeout 3 --max-time 5 -k "https://localhost:443/" 2>/dev/null || echo "000")

        if [ "$code80" != "000" ] || [ "$code443" != "000" ]; then
            check_pass "Nginx" "运行中 (HTTP: $code80, HTTPS: $code443)"
        else
            check_fail "Nginx" "无响应"
        fi

        # SSL 证书有效期检查
        if [ "$code443" != "000" ] && [ "$code443" != "000" ]; then
            local expiry_date
            expiry_date=$(echo | openssl s_client -connect localhost:443 -servername yourdomain.com 2>/dev/null | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2 || echo "N/A")
            if [ "$expiry_date" != "N/A" ]; then
                local expiry_epoch
                expiry_epoch=$(date -d "$expiry_date" +%s 2>/dev/null || echo "0")
                local now_epoch
                now_epoch=$(date +%s)
                local days_left
                days_left=$(( (expiry_epoch - now_epoch) / 86400 ))

                if [ $days_left -lt 30 ]; then
                    check_warn "SSL 证书" "将在 ${days_left} 天后过期! 到期日: $expiry_date"
                else
                    check_pass "SSL 证书" "有效 (剩余 ${days_left} 天, 到期: $expiry_date)"
                fi
            fi
        fi
    else
        check_warn "Nginx" "容器未运行 (开发模式可能未启用)"
    fi
}

# ============================================================
# 6. 资源使用率检查
# ============================================================
check_resources() {
    echo -e "\n--- [6/6] 资源使用率 ---"

    # Docker 整体资源统计
    if command -v docker stats &>/dev/null; then
        local stats_output
        stats_output=$(docker stats --no-stream --format "{{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}" 2>/dev/null || echo "")

        if [ -n "$stats_output" ]; then
            [ "$VERBOSE" = true ] && echo "$stats_output" | while IFS= read -r line; do
                local mem_usage=$(echo "$line" | awk '{print $3}')
                # 简单检查内存使用是否超过限制
                if echo "$mem_usage" | grep -qE "GiB/[0-9.]+GiB"; then
                    local used total
                    used=$(echo "$mem_usage" | cut -d/ -f1 | tr -d 'GiB')
                    total=$(echo "$mem_usage" | cut -d/ -f2 | tr -d 'GiB')
                    local usage_pct
                    usage_pct=$(echo "scale=0; $used * 100 / $total" | bc 2>/dev/null || echo "0")
                    if [ "${usage_pct:-0}" -gt 85 ]; then
                        check_warn "资源告警" "$line (内存使用率 >85%)"
                    fi
                fi
            done
            check_pass "资源监控" "Docker stats 正常"
        else
            check_warn "资源监控" "无法获取统计数据"
        fi
    else
        check_warn "资源监控" "docker stats 不可用"
    fi

    # 磁盘空间检查
    local disk_avail disk_pct
    disk_avail=$(df -h "$PROJECT_ROOT" | awk 'NR==2 {print $4}')
    disk_pct=$(df "$PROJECT_ROOT" | awk 'NR==2 {print $5}' | tr -d '%')
    if [ "${disk_pct:-100}" -gt 90 ]; then
        check_fail "磁盘空间" "剩余: $disk_avail (使用率: ${disk_pct}% >90%)"
    elif [ "${disk_pct:-0}" -gt 80 ]; then
        check_warn "磁盘空间" "剩余: $disk_avail (使用率: ${disk_pct}% >80%)"
    else
        check_pass "磁盘空间" "剩余: $disk_avail (使用率: ${disk_pct}%)"
    fi
}

# ============================================================
# JSON 输出格式
# ============================================================
output_json() {
    local timestamp
    timestamp=$(date -Iseconds)
    local overall_status="pass"
    [ $FAIL_COUNT -gt 0 ] && overall_status="fail"
    [ $WARN_COUNT -gt 0 ] && [ $overall_status = "pass" ] && overall_status="warn"

    echo "{"
    echo "  \"timestamp\": \"$timestamp\","
    echo "  \"project\": \"SMYweb3\","
    echo "  \"overall\": \"$overall_status\","
    echo "  \"summary\": {\"pass\": $PASS_COUNT, \"warn\": $WARN_COUNT, \"fail\": $FAIL_COUNT},"
    echo "  \"checks\": ["
    local first=true
    for result in "${CHECK_RESULTS[@]}"; do
        [ "$first" = true ] && first=false || echo ","
        echo -n "    $result"
    done
    echo ""
    echo "  ]"
    echo "}"
}

# ============================================================
# 主流程
# ============================================================
main() {
    echo "╔═════════════════════════════════════════╗"
    echo "║  SMYweb3 健康检查报告                  ║"
    echo "║  时间: $(date '+%Y-%m-%d %H:%M:%S')           ║"
    echo "╚═════════════════════════════════════════╝"

    # 执行所有检查
    check_docker
    check_infrastructure
    check_api
    check_frontends
    check_nginx
    check_resources

    # 输出汇总
    echo -e "\n═════════════════════════════════════════"
    echo -e "  检查汇总: ${GREEN}通过 $PASS_COUNT${NC} | ${YELLOW}警告 $WARN_COUNT${NC} | ${RED}失败 $FAIL_COUNT${NC}"
    echo -e "═════════════════════════════════════════"

    # 输出模式判断
    if [ "$JSON_OUTPUT" = true ]; then
        output_json
    fi

    # 返回退出码
    if [ $FAIL_COUNT -gt 0 ]; then
        exit 2
    elif [ $WARN_COUNT -gt 0 ]; then
        exit 1
    else
        exit 0
    fi
}

main
