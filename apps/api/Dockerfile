# ============================================================
# SMYweb3 API - 离线运行模式 (使用 volume mount 模式)
# Dockerfile 只需要准备 base image，数据从主机挂载
# ============================================================
FROM node:20-alpine
WORKDIR /app

# 基础工具
RUN apk add --no-cache openssl wget

# 暴露端口
EXPOSE 3001

ENV DATABASE_URL=file:/app/data/dev.db
ENV NODE_ENV=development
ENV PORT=3001
ENV JWT_SECRET=smyweb3_jwt_dev_secret_key_2026_change_in_production
ENV JWT_EXPIRES_IN=24h
ENV JWT_REFRESH_EXPIRES_IN=7d
ENV REDIS_HOST=redis
ENV REDIS_PORT=6379
ENV CORS_ORIGIN="*"
ENV LOG_LEVEL=info
ENV ENABLE_API_DOCS=true
ENV MOCK_MODE=true

# 健康检查
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
    CMD wget --quiet --tries=1 --spider http://localhost:3001/api/v1/health || exit 1

# 默认启动命令（volume 会覆盖 dist）
CMD ["sh", "-c", "ls -la /app/data/ 2>&1 | head -3 && echo '--- Starting API ---' && node dist/main.js"]
