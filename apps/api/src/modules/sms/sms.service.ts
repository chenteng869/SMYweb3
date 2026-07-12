import { Injectable, BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { RedisService } from '../../common/services/redis.service';

const I18N_SMS: Record<string, Record<string, string>> = {
  INVALID_PHONE: {
    'zh-CN': '手机号格式不正确',
    'en-US': 'Invalid phone number format',
  },
  RATE_LIMIT: {
    'zh-CN': '操作过于频繁，请60秒后重试',
    'en-US': 'Too many requests, please try again in 60 seconds',
  },
  DAILY_LIMIT: {
    'zh-CN': '今日发送次数已达上限，请明天再试',
    'en-US': 'Daily limit reached, please try again tomorrow',
  },
  SEND_FAILED: {
    'zh-CN': '短信发送失败，请稍后重试',
    'en-US': 'SMS sending failed, please try again later',
  },
  CODE_SENT: {
    'zh-CN': '验证码已发送',
    'en-US': 'Verification code sent',
  },
};

function smsT(key: string, lang: string): string {
  return I18N_SMS[key]?.[lang] || I18N_SMS[key]?.['zh-CN'] || key;
}

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);
  private readonly isMockMode: boolean;

  constructor(
    private configService: ConfigService,
    private redis: RedisService
  ) {
    this.isMockMode = this.configService.get<string>('SMS_MODE', 'mock') === 'mock';
    if (this.isMockMode) {
      this.logger.warn('⚠️ SMS 服务运行在 MOCK 模式，验证码将打印到控制台（不发送真实短信）');
    }
  }

  /**
   * 发送短信验证码
   * - 同一手机号 60 秒内不能重复发送
   * - 每日每号码最多 10 条
   * - 验证码 6 位数字，有效期 5 分钟（存 Redis）
   */
  async sendCode(
    phone: string,
    scene: string = 'register',
    language: string = 'zh-CN'
  ): Promise<{ success: boolean; message: string }> {
    const startTime = Date.now();

    // 手机号格式校验（简单校验）
    if (!/^1[3-9]\d{9}$/.test(phone)) {
      throw new BadRequestException(smsT('INVALID_PHONE', language));
    }

    const cooldownKey = `sms:cooldown:${phone}`;
    const dailyCountKey = `sms:daily:${phone}:${new Date().toISOString().slice(0, 10)}`;

    // 检查 60 秒冷却
    const cooldownExists = await this.redis.exists(cooldownKey);
    if (cooldownExists) {
      throw new BadRequestException(smsT('RATE_LIMIT', language));
    }

    // 检查每日发送次数限制
    const dailyCountStr = await this.redis.get(dailyCountKey);
    const dailyCount = dailyCountStr ? parseInt(dailyCountStr, 10) : 0;
    if (dailyCount >= 10) {
      throw new BadRequestException(smsT('DAILY_LIMIT', language));
    }

    // 生成 6 位验证码
    const code = Math.floor(100000 + Math.random() * 900000).toString();

    // 存储验证码到 Redis（有效期 5 分钟）
    await this.redis.set(`sms:code:${phone}:${scene}`, code, 300);

    // 设置 60 秒冷却
    await this.redis.set(cooldownKey, '1', 60);

    // 增加每日计数
    if (dailyCount === 0) {
      await this.redis.set(dailyCountKey, '1', 86400); // 当天有效
    } else {
      await this.redis.incr(dailyCountKey);
    }

    // 发送短信（mock 模式或真实发送）
    if (this.isMockMode) {
      this.logger.warn(`╔════════════════════════════════════════════════════════════╗`);
      this.logger.warn(`║  [SMS-MOCK MODE] 验证码已生成（未发送真实短信）              ║`);
      this.logger.warn(`║  📱 手机号: ${phone}                                        `);
      this.logger.warn(`║  🔢 验证码: ${code}                                            `);
      this.logger.warn(`║  📋 场景: ${scene}  |  ⏱ 有效期: 5分钟                      `);
      this.logger.warn(`╚════════════════════════════════════════════════════════════╝`);
    } else {
      try {
        await this.sendAliyunSms(phone, code, language);
        this.logger.log(
          `[sendCode] 短信发送成功 | phone=${phone} | scene=${scene} | latency=${Date.now() - startTime}ms`
        );
      } catch (error) {
        this.logger.error(
          `[sendCode] 短信发送失败 | phone=${phone} | error=${(error as Error).message}`
        );
        throw new BadRequestException(smsT('SEND_FAILED', language));
      }
    }

    return { success: true, message: smsT('CODE_SENT', language) };
  }

  /**
   * 验证短信验证码
   */
  async verifyCode(phone: string, code: string, scene: string = 'register'): Promise<boolean> {
    const storedCode = await this.redis.get(`sms:code:${phone}:${scene}`);
    if (!storedCode || storedCode !== code) {
      this.logger.warn(`[verifyCode] 验证失败 | phone=${phone} | scene=${scene}`);
      return false;
    }
    // 验证成功后删除验证码（防止重复使用）
    await this.redis.del(`sms:code:${phone}:${scene}`);
    this.logger.log(`[verifyCode] 验证成功 | phone=${phone} | scene=${scene}`);
    return true;
  }

  /**
   * 调用阿里云 SDK 发送短信（支持中英双模板）
   */
  private async sendAliyunSms(
    phone: string,
    code: string,
    language: string = 'zh-CN'
  ): Promise<void> {
    const startTime = Date.now();

    // 根据语言选择模板CODE
    const templateCodeKey =
      language === 'en-US' ? 'ALIYUN_SMS_TEMPLATE_CODE_EN' : 'ALIYUN_SMS_TEMPLATE_CODE';
    const templateCode =
      this.configService.get<string>(templateCodeKey) ||
      this.configService.get<string>('ALIYUN_SMS_TEMPLATE_CODE');

    const accessKeyId = this.configService.get<string>('ALIYUN_SMS_ACCESS_KEY_ID');
    const accessKeySecret = this.configService.get<string>('ALIYUN_SMS_ACCESS_KEY_SECRET');
    const signName = this.configService.get<string>('ALIYUN_SMS_SIGN_NAME');

    if (!accessKeyId || !accessKeySecret) {
      this.logger.error('[sendAliyunSms] 缺少阿里云 SMS AccessKey 配置');
      throw new Error(
        '缺少阿里云 SMS AccessKey 配置（ALIYUN_SMS_ACCESS_KEY_ID / ALIYUN_SMS_ACCESS_KEY_SECRET）'
      );
    }
    if (!signName || !templateCode) {
      this.logger.error('[sendAliyunSms] 缺少阿里云 SMS 签名/模板配置');
      throw new Error(
        '缺少阿里云 SMS 签名或模板配置（ALIYUN_SMS_SIGN_NAME / ALIYUN_SMS_TEMPLATE_CODE）'
      );
    }

    this.logger.log(
      `[sendAliyunSms] 开始发送 | phone=${phone} | signName=${signName} | template=${templateCode}`
    );

    let Client: any, SendSmsRequest: any;
    let dysmsapi: any = null;
    let sms20171111: any = null;

    // 动态导入阿里云 SDK（可选依赖）
    // @ts-expect-error - 阿里云SDK为可选依赖
    try {
      dysmsapi = await import('@alicloud/dysmsapi20170525');
    } catch {
      this.logger.debug('[sendAliyunSms] @alicloud/dysmsapi20170525 未安装');
    }
    // @ts-expect-error - 阿里云SDK为可选依赖
    try {
      sms20171111 = await import('@alicloud/sms20171111');
    } catch {
      this.logger.debug('[sendAliyunSms] @alicloud/sms20171111 未安装');
    }

    if (dysmsapi) {
      Client = dysmsapi.default;
      SendSmsRequest = dysmsapi.SendSmsRequest;
    } else if (sms20171111) {
      Client = sms20171111.default;
      SendSmsRequest = sms20171111.SendSmsRequest;
    } else {
      this.logger.error(
        '[sendAliyunSms] 阿里云短信 SDK 均未安装，请执行: npm install @alicloud/dysmsapi20170525'
      );
      throw new Error(
        '阿里云短信 SDK 未安装（需要 @alicloud/dysmsapi20170525 或 @alicloud/sms20171111）'
      );
    }

    try {
      const client = new Client({
        accessKeyId,
        accessKeySecret,
        endpoint: 'dysmsapi.aliyuncs.com',
      });

      const request = new SendSmsRequest({
        phoneNumbers: phone,
        signName,
        templateCode,
        templateParam: JSON.stringify({ code }),
      });

      const response = await client.sendSms(request);
      const latencyMs = Date.now() - startTime;

      if (response.body.code !== 'OK') {
        this.logger.error(
          `[sendAliyunSms] 阿里云返回错误 | code=${response.body.code} | message=${response.body.message} | requestId=${response.body.requestId} | latency=${latencyMs}ms`
        );
        throw new Error(`阿里云短信发送失败: ${response.body.message} (${response.body.code})`);
      }

      this.logger.log(
        `[sendAliyunSms] 发送成功 | phone=${phone} | bizId=${response.body.bizId} | requestId=${response.body.requestId} | latency=${latencyMs}ms`
      );
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      this.logger.error(
        `[sendAliyunSms] 发送异常 | phone=${phone} | latency=${latencyMs}ms | error=${(error as Error).message}`
      );
      throw error;
    }
  }
}
