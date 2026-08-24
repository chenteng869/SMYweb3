import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

/**
 * 配置验证服务
 *
 * 🔴 核心原则：生产环境缺失必填Key → 直接报错启动失败
 * 🟡 开发环境：可通过 MOCK_MODE=true 显式启用Mock
 *
 * 使用方式：
 * - 生产部署：复制 .env.production.template 为 .env，填入所有[必填]项
 * - 本地开发：设置 MOCK_MODE=true + 填写想测试的真实Key
 */
@Injectable()
export class ConfigValidationService implements OnModuleInit {
  private readonly logger = new Logger(ConfigValidationService.name);

  // 必填配置项定义 (key => { description, envVar })
  private readonly REQUIRED_CONFIGS: Record<string, { desc: string; env: string }> = {
    // === 认证与安全 ===
    JWT_SECRET: { desc: 'JWT签名密钥(至少32字符)', env: 'JWT_SECRET' },

    // === #17 用户注册 + #18 短信验证码 ===
    ALIYUN_SMS_ACCESS_KEY_ID: { desc: '阿里云短信AccessKey', env: 'ALIYUN_SMS_ACCESS_KEY_ID' },
    ALIYUN_SMS_ACCESS_KEY_SECRET: { desc: '阿里云短信Secret', env: 'ALIYUN_SMS_ACCESS_KEY_SECRET' },
    ALIYUN_SMS_SIGN_NAME: { desc: '短信签名名称', env: 'ALIYUN_SMS_SIGN_NAME' },
    ALIYUN_SMS_TEMPLATE_CODE: { desc: '短信模板CODE', env: 'ALIYUN_SMS_TEMPLATE_CODE' },

    // === #4 AI聊天(LLM) ===
    DEEPSEEK_API_KEY: { desc: 'DeepSeek API Key', env: 'DEEPSEEK_API_KEY' },

    // === #5 TTS语音合成 ===
    VOLCENGINE_TTS_APP_ID: { desc: '火山引擎TTS AppID', env: 'VOLCENGINE_TTS_APP_ID' },
    VOLCENGINE_TTS_ACCESS_KEY: { desc: '火山引擎TTS AccessKey', env: 'VOLCENGINE_TTS_ACCESS_KEY' },
    VOLCENGINE_TTS_SECRET_KEY: { desc: '火山引擎TTS SecretKey', env: 'VOLCENGINE_TTS_SECRET_KEY' },

    // === #7 支付网关 (至少1个通道) ===
    STRIPE_SECRET_KEY: { desc: 'Stripe Secret Key', env: 'STRIPE_SECRET_KEY' },

    // === #8 KYC/AML审核 ===
    SUMSUB_API_KEY: { desc: 'Sumsub API Key', env: 'SUMSUB_API_KEY' },
    SUMSUB_SECRET_KEY: { desc: 'Sumsub Secret Key', env: 'SUMSUB_SECRET_KEY' },

    // === #9/#10 区块链(DID/SBT) ===
    BLOCKCHAIN_RPC_URL: { desc: '区块链节点RPC URL', env: 'BLOCKCHAIN_RPC_URL' },
    BLOCKCHAIN_PRIVATE_KEY: { desc: '区块链钱包私钥', env: 'BLOCKCHAIN_PRIVATE_KEY' },

    // === #1 OCR文字识别 ===
    BAIDU_OCR_API_KEY: { desc: '百度OCR API Key', env: 'BAIDU_OCR_API_KEY' },
    BAIDU_OCR_SECRET_KEY: { desc: '百度OCR Secret Key', env: 'BAIDU_OCR_SECRET_KEY' },

    // === #2 企业工商注册 ===
    COMPANY_API_KEY: { desc: '工商数据API Key', env: 'COMPANY_API_KEY' },

    // === #19 短视频上传(MinIO) ===
    MINIO_ENDPOINT: { desc: 'MinIO存储地址', env: 'MINIO_ENDPOINT' },
    MINIO_ACCESS_KEY: { desc: 'MinIO AccessKey', env: 'MINIO_ACCESS_KEY' },
    MINIO_SECRET_KEY: { desc: 'MinIO SecretKey', env: 'MINIO_SECRET_KEY' },

    // === #21 N8N工作流 ===
    N8N_SERVER_URL: { desc: 'N8N服务器地址', env: 'N8N_SERVER_URL' },
    N8N_API_KEY: { desc: 'N8N API Key', env: 'N8N_API_KEY' },

    // === #22 VMOS云手机 ===
    VMOS_API_KEY: { desc: 'VMOS API Key', env: 'VMOS_API_KEY' },

    // === #24 钱包连接 ===
    WALLETCONNECT_PROJECT_ID: { desc: 'WalletConnect Project ID', env: 'WALLETCONNECT_PROJECT_ID' },

    // === #25 消息推送 ===
    FIREBASE_PROJECT_ID: { desc: 'Firebase项目ID', env: 'FIREBASE_PROJECT_ID' },
  };

  // 可选配置（有默认值）
  private readonly OPTIONAL_CONFIGS: Record<string, { defaultValue: string }> = {
    NODE_ENV: { defaultValue: 'development' },
    PORT: { defaultValue: '3001' },
    AI_MODEL: { defaultValue: 'deepseek-chat' },
    AI_MAX_HISTORY_ROUNDS: { defaultValue: '20' },
    VOLCENGINE_TTS_VOICE: { defaultValue: 'zh_female_shuangkuaisisi_moon_bigtts' },
    VOLCENGINE_TTS_MAX_CONCURRENT: { defaultValue: '3' },
    SMS_CODE_EXPIRY_MINUTES: { defaultValue: '5' },
    SMS_COOLDOWN_SECONDS: { defaultValue: '60' },
    BLOCKCHAIN_CHAIN_ID: { defaultValue: '56' },
    DLC_SEED_DATA: { defaultValue: 'true' },
    LOG_LEVEL: { defaultValue: 'info' },
  };

  async onModuleInit() {
    this.validate();
  }

  /**
   * 执行完整配置验证
   * 生产环境：缺失必填项 → 抛出错误 → 应用无法启动
   * 开发环境+MOCK_MODE：警告但不阻断
   */
  validate() {
    const nodeEnv = process.env.NODE_ENV || 'development';
    const isProduction = nodeEnv === 'production';
    const isMockMode = process.env.MOCK_MODE === 'true';

    this.logger.log(
      `🔍 开始配置验证 [环境: ${nodeEnv}] [Mock模式: ${isMockMode ? '开启' : '关闭'}]`
    );

    const errors: string[] = [];
    const warnings: string[] = [];

    // 1. 检查必填配置
    for (const [key, config] of Object.entries(this.REQUIRED_CONFIGS)) {
      const value = process.env[config.env];
      if (!value || value.includes('[必填]') || value === 'undefined') {
        const msg = `❌ 缺少必填配置: ${config.env} (${config.desc})`;
        if (isProduction) {
          errors.push(msg);
        } else if (!isMockMode) {
          warnings.push(msg);
        }
      }
    }

    // 2. 检查支付通道（至少需要1个）
    const hasPaymentChannel = [
      process.env.STRIPE_SECRET_KEY,
      process.env.ALIPAY_PRIVATE_KEY,
      process.env.WECHAT_API_KEY,
      process.env.PAYPAL_CLIENT_SECRET,
      process.env.USDT_TRC20_WALLET_ADDRESS,
    ].some((v) => v && !v.includes('[必填]'));

    if (!hasPaymentChannel && !isMockMode) {
      warnings.push('⚠️ 未配置任何支付通道 (Stripe/支付宝/微信/PayPal/USDT 至少1个)');
    }

    // 3. 检查区块链配置完整性
    if (process.env.BLOCKCHAIN_RPC_URL && !process.env.BLOCKCHAIN_PRIVATE_KEY) {
      warnings.push('⚠️ 配置了区块链RPC但缺少私钥');
    }

    // 4. 输出结果
    if (warnings.length > 0) {
      this.logger.warn(`⚠️ 发现 ${warnings.length} 个配置问题:`);
      warnings.forEach((w) => this.logger.warn(`   ${w}`));
      if (!isMockMode) {
        this.logger.warn('💡 提示: 设置 MOCK_MODE=true 可跳过这些检查(仅限开发环境)');
      }
    }

    if (errors.length > 0) {
      this.logger.error(`🔴 ${errors.length} 个必填配置缺失，生产环境无法启动:`);
      errors.forEach((e) => this.logger.error(`   ${e}`));
      this.logger.error('');
      this.logger.error('📋 解决步骤:');
      this.logger.error('   1. 复制 .env.production.template 为 .env');
      this.logger.error('   2. 填写所有 [必填] 项的真实值');
      this.logger.error('   3. 重启应用');
      throw new Error(`配置验证失败: ${errors.length} 个必填项缺失`);
    }

    // 5. 成功
    const configuredCount = Object.keys(this.REQUIRED_CONFIGS).length - errors.length;
    this.logger.log(
      `✅ 配置验证通过 (${configuredCount}/${Object.keys(this.REQUIRED_CONFIGS).length} 必填项已配置)`
    );

    if (isMockMode) {
      this.logger.warn('⚠️ 当前为 Mock 模式 - 外部调用将返回模拟数据');
      this.logger.warn('   生产部署前请确保关闭 MOCK_MODE 并填写所有真实Key');
    }
  }

  /**
   * 运行时检查单个配置（供各Service使用）
   */
  requireConfig(envVar: string, description: string): string {
    const value = process.env[envVar];
    if (!value || value.includes('[必填]')) {
      if (process.env.MOCK_MODE === 'true') {
        this.logger.warn(`[Mock] ${description} 未配置，将使用模拟数据`);
        return '';
      }
      throw new Error(`运行时配置缺失: ${envVar} (${description}) - 请在 .env 中配置`);
    }
    return value;
  }

  /**
   * 检查是否处于Mock模式
   */
  isMockMode(): boolean {
    return process.env.MOCK_MODE === 'true';
  }

  /**
   * 获取所有已配置的服务状态概览
   */
  getServiceStatus(): Record<string, { configured: boolean; provider?: string }> {
    return {
      database: { configured: !!process.env.DATABASE_URL },
      sms: {
        configured: !!(
          process.env.ALIYUN_SMS_ACCESS_KEY_ID &&
          !process.env.ALIYUN_SMS_ACCESS_KEY_ID?.includes('[必填]')
        ),
        provider: 'Aliyun SMS',
      },
      ai: {
        configured: !!(
          process.env.DEEPSEEK_API_KEY && !process.env.DEEPSEEK_API_KEY?.includes('[必填]')
        ),
        provider: process.env.AI_MODEL || 'deepseek-chat',
      },
      tts: {
        configured: !!(
          process.env.VOLCENGINE_TTS_APP_ID &&
          !process.env.VOLCENGINE_TTS_APP_ID?.includes('[必填]')
        ),
        provider: 'Volcengine TTS',
      },
      payment: {
        configured: [
          process.env.STRIPE_SECRET_KEY,
          process.env.ALIPAY_PRIVATE_KEY,
          process.env.WECHAT_API_KEY,
        ].some((v) => v && !v?.includes('[必填]')),
        provider: 'Multi-channel',
      },
      kyc: {
        configured: !!(
          process.env.SUMSUB_API_KEY && !process.env.SUMSUB_API_KEY?.includes('[必填]')
        ),
        provider: 'Sumsub',
      },
      blockchain: {
        configured: !!(
          process.env.BLOCKCHAIN_RPC_URL && !process.env.BLOCKCHAIN_RPC_URL?.includes('[必填]')
        ),
        provider: `Chain#${process.env.BLOCKCHAIN_CHAIN_ID || '56'}`,
      },
      ocr: {
        configured: !!(
          process.env.BAIDU_OCR_API_KEY && !process.env.BAIDU_OCR_API_KEY?.includes('[必填]')
        ),
        provider: 'Baidu OCR',
      },
      company: {
        configured: !!(
          process.env.COMPANY_API_KEY && !process.env.COMPANY_API_KEY?.includes('[必填]')
        ),
        provider: process.env.COMPANY_API_PROVIDER || 'apipiu',
      },
      storage: { configured: !!process.env.MINIO_ENDPOINT, provider: 'MinIO' },
      n8n: {
        configured: !!(process.env.N8N_SERVER_URL && process.env.N8N_API_KEY),
        provider: 'N8N',
      },
      vmos: {
        configured: !!(process.env.VMOS_API_KEY && !process.env.VMOS_API_KEY?.includes('[必填]')),
        provider: 'VMOS',
      },
      walletconnect: {
        configured: !!(
          process.env.WALLETCONNECT_PROJECT_ID &&
          !process.env.WALLETCONNECT_PROJECT_ID?.includes('[必填]')
        ),
        provider: 'WalletConnect',
      },
      push: {
        configured: !!(
          process.env.FIREBASE_PROJECT_ID && !process.env.FIREBASE_PROJECT_ID?.includes('[必填]')
        ),
        provider: 'Firebase',
      },
    };
  }
}
