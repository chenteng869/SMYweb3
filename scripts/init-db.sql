-- WOPC Platform - MySQL 初始化脚本
-- 此文件在 Docker 容器首次启动时自动执行

CREATE DATABASE IF NOT EXISTS wopc_platform CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE wopc_platform;

-- 基础表结构将由 Prisma 自动管理
-- 此处仅用于初始化数据库和设置默认参数

SET GLOBAL innodb_file_per_table = 1;
SET GLOBAL innodb_buffer_pool_size = 268435456; -- 256MB
SET GLOBAL max_connections = 200;
SET GLOBAL wait_timeout = 600;
SET GLOBAL interactive_timeout = 600;
