/**
 * ============================================================
 * SMYweb3 — PM2 进程管理配置
 * 用途: 生产环境 Node.js 应用的进程守护、集群模式、自动重启
 *
 * 使用方式:
 *   pm2 start deployment/pm2/ecosystem.config.js --env production
 *   pm2 reload deployment/pm2/ecosystem.config.js --env production
 *   pm2 logs smyweb3-api
 *   pm2 monit
 *
 * 注意: 此配置适用于非 Docker 部署场景 (传统服务器部署)
 *       Docker 部署请使用 docker-compose.prod.yml 中的 restart 策略
 * ============================================================
 */

module.exports = {
  /**
   * 应用配置数组
   * 每个 PM2 托管的应用在此定义
   */
  apps: [
    {
      // ===== NestJS API 服务 =====
      name: 'smyweb3-api',

      // 入口文件路径 (相对于 cwd)
      script: 'dist/main.js',

      // 工作目录: API 项目根目录
      cwd: './apps/api',

      // ===== 集群模式配置 =====
      // cluster: 多实例负载均衡，充分利用多核 CPU
      // fork: 单实例调试模式
      exec_mode: 'cluster',

      // 实例数量: 'max' 自动使用所有 CPU 核心，也可指定数字
      instances: 'max',

      // ===== 环境变量 =====
      env: {
        NODE_ENV: 'development',
        PORT: 3001,
        LOG_LEVEL: 'debug',
      },
      // 生产环境覆盖变量
      env_production: {
        NODE_ENV: 'production',
        PORT: 3001,
        LOG_LEVEL: 'warn',
      },

      // ===== 自动重启策略 =====
      autorestart: true,           // 崩溃后自动重启
      max_restarts: 10,            // 10秒内最多重启次数 (超出则停止)
      restart_delay: 3000,         // 重启间隔 (毫秒)

      // ===== 内存限制 =====
      // 超过此内存占用时自动重启 (防止内存泄漏)
      max_memory_restart: '512M',

      // ===== 日志配置 =====
      error_file: '../../logs/api-error.log',    // 错误日志路径
      out_file: '../../logs/api-out.log',         // 输出日志路径
      merge_logs: true,                           // 合并所有实例的日志
      time: 'YYYY-MM-DD HH:mm:ss Z',             // 日志时间戳格式

      // ===== 监控与开发 =====
      watch: false,          // 生产环境关闭文件监听热重载
      ignore_watch: [        // 忽略监听的目录
        'node_modules',
        'logs',
        '*.log',
        'coverage',
      ],

      // ===== 高级配置 =====
      kill_timeout: 5000,     // 强制终止超时 (毫秒)
      wait_ready: true,       // 等待 ready 信号后再标记为 online
      listen_timeout: 10000,  // 就绪检查超时

      // ===== 进程管理 =====
      min_uptime: '10s',     // 最小运行时间 (启动后此时间内崩溃计入 max_restarts)

      // ===== 源码映射 (便于调试) ****/
      source_map_support: true,
    },

    // 如需托管其他 Node.js 服务可在此添加:
    // {
    //   name: 'smyweb3-worker',
    //   script: 'dist/worker.js',
    //   cwd: './apps/api',
    //   exec_mode: 'fork',
    //   instances: 1,
    //   ...
    // },
  ],

  /**
   * 部署配置 (PM2 deploy 功能)
   * 用途: 通过 SSH 从 Git 仓库拉取代码并部署到远程服务器
   *
   * 使用方式:
   *   pm2 deploy ecosystem.config.js production setup    # 初始化部署目录
   *   pm2 deploy ecosystem.config.js production           # 执行部署更新
   */
  deploy: {
    production: {
      // 远程服务器用户名
      user: 'deploy',

      // 远程服务器地址列表 (支持多台服务器)
      host: ['your-server-ip'],

      // Git 仓库信息
      ref: 'origin/main',                                    // 分支/标签
      repo: 'git@github.com:your-org/SMYweb3.020260527.git', // Git 仓库地址

      // 服务器上的部署路径
      path: '/opt/smyweb3',

      // 部署前钩子: 更新 Git 引用
      'pre-deploy': 'git fetch origin --all',

      // 部署后钩子: 安装依赖、构建、重启服务
      'post-deploy':
        'npm install && ' +
        'npm run build:api && ' +
        'npx prisma generate && ' +
        'pm2 reload ecosystem.config.js --env production && ' +
        'pm2 save',

      // 环境文件路径 (在目标服务器上)
      env: {
        NODE_ENV: 'production',
      },
    },

    // 预发布环境配置
    staging: {
      user: 'deploy',
      host: ['your-staging-server-ip'],
      ref: 'origin/develop',
      repo: 'git@github.com:your-org/SMYweb3.020260527.git',
      path: '/opt/smyweb3-staging',
      'post-deploy':
        'npm install && ' +
        'npm run build:api && ' +
        'pm2 reload ecosystem.config.js --env staging && ' +
        'pm2 save',
    },
  },
};
