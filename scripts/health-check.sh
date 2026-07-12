#!/bin/bash
# 健康检查脚本 - 可加入 cron 每5分钟执行
TIMESTAMP=$(date '+%Y-%m-%d %H:%M:%S')
LOG_FILE="/var/log/wopc-health.log"

check_api() {
    STATUS=$(curl -sf -o /dev/null -w "%{http_code}" http://localhost:3001/api/health 2>/dev/null || echo "000")
    if [ "$STATUS" = "200" ]; then
        echo "[$TIMESTAMP] API: OK ($STATUS)" >> "$LOG_FILE"
        return 0
    else
        echo "[$TIMESTAMP] API: FAIL ($STATUS)" >> "$LOG_FILE"
        # 可选: 发送告警通知 (webhook/email)
        return 1
    fi
}

check_db() {
    if docker exec wopc-mysql mysqladmin ping -h localhost > /dev/null 2>&1; then
        echo "[$TIMESTAMP] MySQL: OK" >> "$LOG_FILE"
    else
        echo "[$TIMESTAMP] MySQL: FAIL" >> "$LOG_FILE"
    fi
}

check_redis() {
    if docker exec wopc-redis redis-cli ping > /dev/null 2>&1; then
        echo "[$TIMESTAMP] Redis: OK" >> "$LOG_FILE"
    else
        echo "[$TIMESTAMP] Redis: FAIL" >> "$LOG_FILE"
    fi
}

check_api
check_db
check_redis
