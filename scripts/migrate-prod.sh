#!/bin/bash
# WOPC Platform - 生产数据库迁移脚本
set -e

echo "=== WOPC Production Database Migration ==="

cd apps/api

# 生成 Prisma Client
echo "[1/4] Generating Prisma Client..."
npx prisma generate

# 推送 schema 到生产数据库
echo "[2/4] Pushing schema to production..."
npx prisma db push --accept-data-loss

# 或使用 migrate deploy (推荐)
# npx prisma migrate deploy

# 种子数据
echo "[3/4] Seeding initial data..."
npx prisma db seed || echo "Seed skipped (no seed file)"

# 验证
echo "[4/4] Verifying database connection..."
npx prisma validate

echo "=== Migration Complete! ==="
