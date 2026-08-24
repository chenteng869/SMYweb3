import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SmsProvider, SmsSendResult, SmsVerifyResult } from './sms-provider.interface';

/**
 * 阿里云短信服务提供者
 *
 * 使用阿里云 SDK (@alicloud/dysmsapi20170525) 发送短信
 * 从环境变量读取配置：
 * - ALIYUN_SMS_ACCESS_KEY_ID
 * - ALIYUN_SMS_ACCESS_KEY_SECRET
 * - ALIYUN_SMS_SIGN_NAME
 * - ALIYUN_SMS_TEMPLATE_CODE
 */
@Injectable()
export class AliyunSmsProvider implements SmsProvider {
  readonly name = 'aliyun';
  private readonly logger = new Logger(AliyunSmsProvider.name);

  private readonly accessKeyId: string;
  private readonly accessKeySecret: string;
  private readonly signName: string;
  private readonly templateCode: string;

  constructor(private configService: ConfigService) {
    this.accessKeyId = this.configService.get<string>('ALIYUN_SMS_ACCESS_KEY_ID', '');
    this.accessKeySecret = this.configService.get<string>('ALIYUN_SMS_ACCESS_KEY_SECRET', '');
    this.signName = this.configService.get<string>('ALIYUN_SMS_SIGN_NAME', '');
    this.templateCode = this.configService.get<string>('ALIYUN_SMS_TEMPLATE_CODE', '');

    if (!this.accessKeyId || !this.accessKeySecret) {
      this.logger.warn(
        '[AliyunSmsProvider] 缺少 AccessKey 配置，sendCode()/sendMessage() 调用将失败'
      );
    } else {
      this.logger.log(
        `[AliyunSmsProvider] 初始化完成 | signName=${this.signName} | template=${this.templateCode}`
      );
    }
  }

  /**
   * 发送验证码短信
   */
  async sendCode(phone: string, code: string): Promise<SmsSendResult> {
    this.ensureConfig();

    return this.sendMessage(phone, this.templateCode, { code });
  }

  /**
   * 发送模板短信
   */
  async sendMessage(
    phone: string,
    templateCode: string,
    params: Record<string, string>
  ): Promise<SmsSendResult> {
    this.ensureConfig();

    const startTime = Date.now();
    const effectiveTemplate = templateCode || this.templateCode;

    this.logger.log(
      `[AliyunSms] sendMessage() 开始 | phone=${phone} | template=${effectiveTemplate} | signName=${this.signName}`
    );

    try {
      // 动态导入阿里云 SDK（可选依赖）
      let Client: any, SendSmsRequest: any;
      let dysmsapi: any = null;

      // @ts-ignore - 阿里云SDK为可选依赖（动态 import 不触发 TS2307）
      try {
        dysmsapi = await import('@alicloud/dysmsapi20170525');
      } catch {
        throw new Error('阿里云短信 SDK 未安装。请执行: npm install @alicloud/dysmsapi20170525');
      }

      Client = dysmsapi.default;
      SendSmsRequest = dysmsapi.SendSmsRequest;

      const client = new Client({
        accessKeyId: this.accessKeyId,
        accessKeySecret: this.accessKeySecret,
        endpoint: 'dysmsapi.aliyuncs.com',
      });

      const request = new SendSmsRequest({
        phoneNumbers: phone,
        signName: this.signName,
        templateCode: effectiveTemplate,
        templateParam: JSON.stringify(params),
      });

      const response = await client.sendSms(request);
      const latencyMs = Date.now() - startTime;

      if (response.body.code !== 'OK') {
        this.logger.error(
          `[AliyunSms] 发送失败 | code=${response.body.code} | message=${response.body.message} | requestId=${response.body.requestId}`
        );
        return {
          success: false,
          provider: this.name,
          cost: 0,
        };
      }

      this.logger.log(
        `[AliyunSms] 发送成功 | phone=${phone} | bizId=${response.body.bizId} | latency=${latencyMs}ms`
      );

      return {
        success: true,
        messageId: response.body.bizId,
        provider: this.name,
        cost: 0.045, // 阿里云国内短信约 ¥0.045/条
      };
    } catch (error) {
      const latencyMs = Date.now() - startTime;
      this.logger.error(
        `[AliyunSms] 发送异常 | latency=${latencyMs}ms | error=${(error as Error).message}`
      );
      throw error;
    }
  }

  /**
   * 验证验证码（由 Redis 层处理，此处仅做兼容）
   */
  async verifyCode(_phone: string, _code: string): Promise<SmsVerifyResult> {
    // Aliyun SMS 不提供验证码校验服务，由上层 SmsService 通过 Redis 实现
    this.logger.warn('[AliyunSms] verifyCode() 由上层服务通过 Redis 实现，此方法仅作接口兼容');
    return { valid: false };
  }

  /**
   * 健康检查
   */
  async healthCheck(): Promise<boolean> {
    if (!this.accessKeyId || !this.accessKeySecret) return false;

    try {
      // 尝试查询发送记录来检测连通性
      let Client: any, QuerySendDetailsRequest: any;
      try {
        // @ts-ignore - 阿里云SDK为可选依赖（动态 import 不触发 TS2307）
        const dysmsapi = await import('@alicloud/dysmsapi20170525');
        Client = dysmsapi.default;
        QuerySendDetailsRequest = dysmsapi.QuerySendDetailsRequest;
      } catch {
        return false; // SDK 未安装
      }

      const client = new Client({
        accessKeyId: this.accessKeyId,
        accessKeySecret: this.accessKeySecret,
        endpoint: 'dysmsapi.aliyuncs.com',
      });

      const request = new QuerySendDetailsRequest({
        phoneNumber: '13800000000',
        sendDate: new Date().toISOString().slice(0, 10).replace(/-/g, ''),
        pageSize: 1,
        currentPage: 1,
      });

      await client.querySendDetails(request);
      return true;
    } catch {
      return false;
    }
  }

  // ==================== 私有方法 ====================

  /**
   * 检查必要配置是否齐全（生产环境保护）
   */
  private ensureConfig(): void {
    if (!this.accessKeyId || !this.accessKeySecret) {
      const isProduction = process.env.NODE_ENV === 'production';
      if (isProduction) {
        throw new Error(
          '生产环境未配置阿里云短信 AccessKey（ALIYUN_SMS_ACCESS_KEY_ID / ALIYUN_SMS_ACCESS_KEY_SECRET），无法发送短信。'
        );
      } else {
        throw new Error(
          '缺少阿里云短信配置（ALIYUN_SMS_ACCESS_KEY_ID / ALIYUN_SMS_ACCESS_KEY_SECRET）。开发环境可使用 Mock SMS Provider 替代。'
        );
      }
    }
    if (!this.signName) {
      throw new Error('缺少阿里云短信签名配置（ALIYUN_SMS_SIGN_NAME）');
    }
  }
}
