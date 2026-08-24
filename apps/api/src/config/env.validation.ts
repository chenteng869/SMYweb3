/**
 * 环境变量验证模块 — 生产级强校验
 *
 * 🔴 生产环境强制校验：
 * - 必填项：JWT_SECRET, DATABASE_URL, REDIS_URL/REDIS_HOST
 * - 禁止 Mock 模式（ENABLE_MOCK/MOCK_MODE=true）
 * - JWT_SECRET 安全性检查（不能是弱密钥，>=32字符）
 * - REFRESH_TOKEN_SECRET 必须存在且独立
 * - CORS_ORIGIN 必须配置（不能为空）
 * - 敏感 API Key 检测（DeepSeek/Stripe/Aliyun）
 *
 * 使用方式：在 main.ts bootstrap() 最开头调用 validateEnv()
 */

export function validateEnv(): void {
  const nodeEnv = process.env.NODE_ENV || 'development';
  const isProduction = nodeEnv === 'production';

  console.log(`[EnvValidation] NODE_ENV=${nodeEnv}`);

  if (!isProduction) {
    console.log('[EnvValidation] 开发环境 - 跳过严格校验');
    return;
  }

  // ========== 生产环境强制检查 ==========
  const errors: string[] = [];
  const warnings: string[] = [];

  // 1. 必填核心变量
  const requiredVars: Array<{ key: string; hint: string }> = [
    { key: 'DATABASE_URL', hint: 'MySQL/PostgreSQL 连接字符串' },
    { key: 'JWT_SECRET', hint: 'JWT 签名密钥 (>=32字符随机串)' },
    { key: 'REFRESH_TOKEN_SECRET', hint: 'Refresh Token 密钥 (>=32字符)' },
    { key: 'CORS_ORIGIN', hint: '允许的跨域来源，逗号分隔' },
  ];

  for (const { key, hint } of requiredVars) {
    if (!process.env[key] || process.env[key].trim() === '') {
      errors.push(`❌ 缺少必填环境变量: ${key} (${hint})`);
    }
  }

  // Redis 至少需要 HOST 或 URL 其中之一
  if (!process.env.REDIS_URL && !process.env.REDIS_HOST) {
    errors.push('❌ 缺少 Redis 配置: 需要设置 REDIS_URL 或 REDIS_HOST + REDIS_PORT');
  }

  // 2. 禁止生产环境启用 Mock
  if (process.env.ENABLE_MOCK === 'true' || process.env.MOCK_MODE === 'true') {
    errors.push('🚫 生产环境禁止启用 Mock 模式 (ENABLE_MOCK/MOCK_MODE=true)');
  }
  if (process.env.PAYMENT_MODE === 'mock') {
    warnings.push('⚠️ PAYMENT_MODE=mock 在生产环境中不安全');
  }

  // 3. JWT Secret 强度检查
  const jwtSecret = process.env.JWT_SECRET;
  if (jwtSecret) {
    const weakPatterns = [
      'dev-secret',
      'secret',
      'change-me',
      'jwt-secret',
      'your-secret-key',
      'super-secret',
      'password',
      'admin',
      'test',
      '123456',
      'abcdef',
    ];
    if (weakPatterns.some((p) => jwtSecret.toLowerCase().includes(p))) {
      errors.push(
        `🔴 JWT_SECRET 使用了弱密钥模式 (${jwtSecret.substring(0, 8)}...)，请使用 >=32 字符强随机密钥`
      );
    }
    if (jwtSecret.length < 32) {
      errors.push(`🔴 JWT_SECRET 长度不足 (${jwtSecret.length}/32)，请使用更长的密钥`);
    }
    // JWT 和 Refresh Token 不能相同
    if (jwtSecret === process.env.REFRESH_TOKEN_SECRET) {
      errors.push('🔴 JWT_SECRET 与 REFRESH_TOKEN_SECRET 不能相同');
    }
  }

  // 4. Refresh Token Secret 检查
  const refreshSecret = process.env.REFRESH_TOKEN_SECRET;
  if (refreshSecret && refreshSecret.length < 32) {
    errors.push(`🔴 REFRESH_TOKEN_SECRET 长度不足 (${refreshSecret.length}/32)`);
  }

  // 5. 敏感 Key 泄露检测（已知泄露格式）
  const sensitiveKeys: Record<string, { pattern: RegExp; name: string }> = {
    DEEPSEEK_API_KEY: { pattern: /^sk-fbabd9e1/, name: 'DeepSeek' },
    STRIPE_SECRET_KEY: { pattern: /^sk_live_/, name: 'Stripe Live' },
    ALIYUN_SMS_ACCESS_KEY_SECRET: { pattern: /^(?!$)/, name: 'Aliyun SMS' },
  };

  for (const [envKey, { pattern, name }] of Object.entries(sensitiveKeys)) {
    const val = process.env[envKey];
    if (!val) continue;
    if (pattern.test(val)) {
      warnings.push(`⚠️ ${name} (${envKey}) 可能使用了已泄露或测试用的密钥，请轮换`);
    }
  }

  // 6. 数据库连接字符串安全性
  const dbUrl = process.env.DATABASE_URL;
  if ((dbUrl && dbUrl.includes('root:root')) || dbUrl.includes('root:@')) {
    warnings.push('⚠️ DATABASE_URL 使用了默认 root 密码，请修改');
  }
  if (dbUrl && dbUrl.includes('localhost') && isProduction) {
    errors.push('🔴 生产环境 DATABASE_URL 不应指向 localhost');
  }

  // 7. 文件扫描模式
  if (process.env.FILE_SCAN_MODE === 'skip' && isProduction) {
    errors.push('🔴 生产环境禁止 FILE_SCAN_MODE=skip（病毒扫描必须开启）');
  }

  // ===== 输出结果 =====
  if (warnings.length > 0) {
    console.warn('\n[EnvValidation] ⚠️ 警告:');
    warnings.forEach((w) => console.warn(`   ${w}`));
  }

  if (errors.length > 0) {
    console.error('\n[EnvValidation] 🔴 生产环境配置验证失败:');
    errors.forEach((e) => console.error(`   ${e}`));
    console.error('\n💡 解决步骤:');
    console.error('   1. 检查 .env 文件或部署配置（如 Docker secrets / K8s Secrets）');
    console.error('   2. 确保所有必填项已正确设置');
    console.error('   3. 禁用 Mock 模式');
    console.error('   4. 使用强随机 JWT_SECRET (openssl rand -base64 48)');
    console.error('   5. 确保 FILE_SCAN_MODE != skip\n');
    throw new Error(`环境验证失败: ${errors.length} 个严重问题`);
  }

  console.log('[EnvValidation] ✅ 生产环境配置验证通过');
}
