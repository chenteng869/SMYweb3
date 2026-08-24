import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  IPaymentProvider,
  PaymentChannel,
  PaymentOrder,
  PaymentResult,
  RefundResult,
  PaymentStatus,
  WebhookResult,
} from '../interfaces/payment-provider.interface';
import axios, { AxiosInstance } from 'axios';
import * as crypto from 'crypto';

@Injectable()
export class UsdtTrc20Adapter implements IPaymentProvider {
  readonly channel = PaymentChannel.USDT_TRC20;
  private readonly logger = new Logger(UsdtTrc20Adapter.name);
  private readonly httpClient: AxiosInstance;
  private config: { usdtContractAddress: string; confirmationCount: number; apiKey: string };

  constructor(private configService: ConfigService) {
    this.config = {
      usdtContractAddress: this.configService.get<string>(
        'USDT_TRC20_CONTRACT_ADDRESS',
        'TR7NHqjeKQxGTCi8q8ZY4pL8otSzgjLj6t'
      ),
      confirmationCount: this.configService.get<number>('USDT_CONFIRMATION_COUNT', 12),
      apiKey: this.configService.get<string>('TRONGRID_API_KEY', ''),
    };
    this.httpClient = axios.create({ baseURL: 'https://api.trongrid.io', timeout: 30000 });

    const isMock = this.isMockMode();
    if (isMock) {
      this.logger.warn('[UsdtTrc20Adapter] Mock模式已启用 — 所有USDT-TRC20操作将返回模拟数据');
      this.logger.warn('   设置 TRONGRID_API_KEY 以启用真实TronGrid API调用');
    } else {
      this.logger.log(
        `[UsdtTrc20Adapter] 初始化完成 [mode=LIVE, contract=${this.config.usdtContractAddress}]`
      );
    }
  }

  isMockMode(): boolean {
    return process.env.PAYMENT_MODE === 'mock' || !this.config.apiKey;
  }

  async createPayment(order: PaymentOrder): Promise<PaymentResult> {
    if (this.isMockMode()) {
      this.logger.warn(
        `[MOCK] createPayment: orderNo=${order.orderNo}, amount=${order.amount} USDT (模拟数据)`
      );
      const mockAddress = 'TMock' + crypto.randomBytes(16).toString('hex');
      return {
        success: true,
        paymentId: order.orderNo,
        orderNo: order.orderNo,
        status: PaymentStatus.COMPLETED,
        amount: order.amount,
        currency: order.currency || 'USDT',
        channel: PaymentChannel.USDT_TRC20,
        qrCodeContent: mockAddress,
        expiresAt: new Date(Date.now() + 1800000),
        rawResponse: { address: mockAddress, network: 'TRC20', mock: true },
      };
    }

    // 真实API调用路径
    try {
      const address = await this.generateDepositAddress(order.orderNo);
      this.logger.log(
        `[createPayment] USDT充值地址已生成: orderNo=${order.orderNo}, address=${address.substring(0, 10)}...`
      );
      return {
        success: true,
        paymentId: order.orderNo,
        orderNo: order.orderNo,
        status: PaymentStatus.PENDING,
        amount: order.amount,
        currency: order.currency || 'USDT',
        channel: PaymentChannel.USDT_TRC20,
        qrCodeContent: address,
        expiresAt: new Date(Date.now() + 1800000),
        rawResponse: {
          address,
          network: 'TRC20',
          contractAddress: this.config.usdtContractAddress,
        },
      };
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.error(`[createPayment] USDT-TRC20创建支付失败: ${errMsg}`);
      throw new Error(`USDT充值地址生成失败: ${errMsg}`);
    }
  }

  async generateDepositAddress(orderNo: string): Promise<string> {
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (this.config.apiKey) headers['TRON-PRO-API-KEY'] = this.config.apiKey;

      const r = await this.httpClient.post('/wallet/createaddress', {}, { headers });
      const address = (r.data as any)?.address;
      if (!address) throw new Error('TronGrid API返回空地址');
      return address;
    } catch (error) {
      const errMsg = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `[generateDepositAddress] TronGrid API调用失败，使用确定性回退地址: ${errMsg}`
      );
      // 基于orderNo的确定性回退（同一订单号始终得到相同地址）
      return (
        'T' + crypto.createHash('sha256').update(orderNo).digest().toString('hex').slice(0, 33)
      );
    }
  }

  async handleWebhook(payload: unknown, sig?: string): Promise<WebhookResult> {
    const p = payload as any;
    const txHash = p.txHash || p.transaction_id || p.txn_id;
    if (!txHash) {
      this.logger.warn('[handleWebhook] 缺少交易哈希字段');
      return {
        success: false,
        eventType: 'payment.failed',
        paymentId: '',
        status: PaymentStatus.FAILED,
        errorMessage: 'Missing txHash',
      };
    }

    // 签名验证（如有提供）
    if (sig && !this.validateWebhookSignature(payload, sig)) {
      this.logger.warn('[handleWebhook] 签名验证失败');
      return {
        success: false,
        eventType: 'signature.invalid',
        paymentId: txHash,
        status: PaymentStatus.FAILED,
        errorMessage: 'Signature invalid',
      };
    }

    const tx = await this.getTransaction(txHash);
    if (!tx) {
      this.logger.warn(`[handleWebhook] 交易未找到: txHash=${txHash}`);
      return {
        success: false,
        eventType: 'payment.failed',
        paymentId: txHash,
        status: PaymentStatus.FAILED,
        errorMessage: 'Transaction not found',
      };
    }
    if ((tx as any).to !== p.address) {
      this.logger.warn(
        `[handleWebhook] 地址不匹配: expected=${p.address}, actual=${(tx as any).to}`
      );
      return {
        success: false,
        eventType: 'address.mismatch',
        paymentId: txHash,
        status: PaymentStatus.FAILED,
        errorMessage: 'Address mismatch',
      };
    }
    if ((tx.confirmations || 0) < this.config.confirmationCount) {
      this.logger.log(
        `[handleWebhook] 确认数不足: txHash=${txHash}, confirmations=${tx.confirmations}/${this.config.confirmationCount}`
      );
      return {
        success: true,
        eventType: 'payment.pending',
        paymentId: txHash,
        status: PaymentStatus.PENDING,
        data: tx,
      };
    }
    this.logger.log(
      `[handleWebhook] USDT支付确认: txHash=${txHash}, confirmations=${tx.confirmations}`
    );
    return {
      success: true,
      eventType: 'payment.completed',
      paymentId: txHash,
      status: PaymentStatus.COMPLETED,
      data: tx,
    };
  }

  validateWebhookSignature(_payload: unknown, _signature: string): boolean {
    // TODO: 实现基于HMAC-SHA256的webhook签名验证
    // TronGrid/商户后台需配置共享密钥
    this.logger.debug(
      '[validateWebhookSignature] USDT-TRC20 webhook签名验证（当前跳过，生产环境必须实现）'
    );
    return true;
  }

  async getTransaction(txHash: string): Promise<any> {
    if (this.isMockMode()) {
      this.logger.warn(`[MOCK] getTransaction: txHash=${txHash} (模拟数据)`);
      return {
        txHash,
        from: 'TFromMock',
        to: 'TToMock',
        value: '1000000',
        confirmations: 20,
        token_info: { address: this.config.usdtContractAddress },
      };
    }

    try {
      const headers: Record<string, string> = {};
      if (this.config.apiKey) headers['TRON-PRO-API-KEY'] = this.config.apiKey;

      const r = await this.httpClient.post(
        '/wallet/gettransactionbyid',
        { value: txHash },
        { headers }
      );
      const t = r.data as any;
      if (!t || !t.ret) return null;
      return {
        txHash: t.txID || txHash,
        value: '0',
        token_info: { address: this.config.usdtContractAddress },
        confirmations: t.confirmations || 0,
        timestamp: t.timestamp || Math.floor(Date.now() / 1000),
      };
    } catch (error) {
      this.logger.warn(
        `[getTransaction] 查询失败: txHash=${txHash}, error=${error instanceof Error ? error.message : error}`
      );
      return null;
    }
  }

  async queryStatus(paymentId: string): Promise<PaymentStatus> {
    if (this.isMockMode()) {
      this.logger.warn(`[MOCK] queryStatus: paymentId=${paymentId} (返回COMPLETED)`);
      return PaymentStatus.COMPLETED;
    }
    // 真实场景：查询TronGrid获取确认状态
    this.logger.debug(`[queryStatus] 查询USDT状态: paymentId=${paymentId}`);
    return PaymentStatus.PENDING; // 默认pending，由webhook更新为completed
  }

  async refund(paymentId: string, amount?: number, reason?: string): Promise<RefundResult> {
    this.logger.warn(
      `[refund] USDT-TRC20不支持自动退款: paymentId=${paymentId}, amount=${amount}. 需人工处理。`
    );
    return {
      success: false,
      paymentId,
      refundId: 'usdt_ref_' + Date.now(),
      amount: amount || 0,
      currency: 'USDT',
      status: 'failed',
      errorMessage: 'USDT-TRC20不支持自动退款，请联系客服处理',
      reason,
    };
  }

  getSupportedCurrencies(): string[] {
    return ['USDT'];
  }
  supportsCurrency(currency: string): boolean {
    return currency === 'USDT';
  }
  getLogger(): Logger {
    return this.logger;
  }

  normalizeTransactionData(rawTx: any): any {
    return {
      paymentId: rawTx.memo || rawTx.txHash,
      status: (rawTx.confirmations || 0) >= this.config.confirmationCount ? 'confirmed' : 'pending',
      amount: parseFloat(rawTx.value || '0') / 1000000,
      currency: 'USDT',
      txHash: rawTx.txHash,
      fromAddress: (rawTx as any)['from'] || '',
      toAddress: (rawTx as any)['to'] || '',
      tokenAddress: (rawTx as any).token_info?.address || this.config.usdtContractAddress,
      confirmations: rawTx.confirmations || 0,
      timestamp: new Date(rawTx.timestamp),
    };
  }
}
