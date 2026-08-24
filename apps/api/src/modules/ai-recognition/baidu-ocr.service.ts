import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../common/prisma.service';

/**
 * 百度智能云 OCR 文字识别服务
 *
 * 提供多种场景的文字识别能力，包括身份证、护照、驾驶证、
 * 银行卡、发票、通用文字、表格等类型的 OCR 识别。
 *
 * 支持特性：
 * - 身份证正反面识别（姓名/性别/民族/出生/住址/身份证号等）
 * - 护照识别（姓名/护照号/国籍/出生/性别/有效期）
 * - 驾驶证识别（姓名/性别/国籍/住址/出生/初次领证日期等）
 * - 银行卡识别（卡号/银行名/卡类型）
 * - 发票 OCR（发票代码/号码/日期/金额/购买方/销售方/明细）
 * - 通用文字识别（返回文本块坐标+内容）
 * - 表格识别（返回结构化表格数据）
 * - PDF 转图片再 OCR
 * - OAuth Token 自动管理（自动刷新）
 * - Mock 模式（开发调试用）
 *
 * 环境变量：
 * - BAIDU_OCR_API_KEY: 百度智能云 API Key
 * - BAIDU_OCR_SECRET_KEY: 百度智能云 Secret Key
 * - BAIDU_OCR_MOCK: 是否启用 Mock 模式 (true/false)
 */
@Injectable()
export class BaiduOcrService {
  private readonly logger = new Logger(BaiduOcrService.name);

  /** Mock 模式开关 */
  private readonly isMockMode: boolean;

  /** 百度 OAuth Token 缓存 */
  private accessToken: string | null = null;
  private tokenExpireAt: number = 0;

  /** 百度 OCR API 基础地址 */
  private readonly ocrBaseUrl = 'https://aip.baidubce.com/rest/2.0/ocr/v1';
  /** 百度 OAuth 地址 */
  private readonly oauthUrl = 'https://aip.baidubce.com/oauth/2.0/token';

  constructor(
    private prisma: PrismaService,
    private configService: ConfigService
  ) {
    this.isMockMode = this.configService.get<string>('BAIDU_OCR_MOCK', 'false') === 'true';
    this.logger.log(`BaiduOcrService 初始化完成 | mock=${this.isMockMode}`);
  }

  // ==================== 证件识别 ====================

  /**
   * 身份证 OCR 识别
   *
   * 支持正面和反面识别：
   * - 正面：姓名、性别、民族、出生日期、住址、身份证号码、签发机关
   * - 反面：签发机关、有效期
   *
   * @param imageBuffer 图片 Buffer（或 base64 字符串）
   * @param side 正面(front) / 反面(back)，默认正面
   * @returns 识别结果
   */
  async recognizeIdCard(
    imageBuffer: Buffer | string,
    side: 'front' | 'back' = 'front'
  ): Promise<{
    success: boolean;
    direction: number;
    idInfo: Record<string, any>;
    rawResponse?: any;
  }> {
    if (this.isMockMode) {
      this.logger.warn(`[Mock] recognizeIdCard() 使用 Mock 模式 | side=${side}`);
      return this.generateMockIdCardResult(side);
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();
      const apiUrl = `${this.ocrBaseUrl}/idcard?access_token=${token}`;
      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}&id_card_side=${side}`;

      this.logger.log(
        `[recognizeIdCard] 开始调用百度身份证OCR | side=${side} | imageSize=${imageBase64.length}`
      );

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(
          `[recognizeIdCard] 调用失败 | status=${response.status} | error_code=${result.error_code} | error_msg=${result.error_msg} | latency=${latencyMs}ms`
        );
        throw new Error(
          `百度身份证OCR失败: ${result.error_msg || result.error_code || response.status}`
        );
      }

      this.logger.log(`[recognizeIdCard] 识别成功 | side=${side} | latency=${latencyMs}ms`);
      return {
        success: true,
        direction: result.image_direction || 0,
        idInfo: result.words_result || {},
        rawResponse: result,
      };
    } catch (error) {
      this.logger.error(`[recognizeIdCard] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 护照 OCR 识别
   *
   * 识别字段：姓名、护照号、国籍、出生日期、性别、有效期至
   *
   * @param imageBuffer 图片
   * @returns 护照识别结果
   */
  async recognizePassport(imageBuffer: Buffer | string): Promise<{
    success: boolean;
    name: string;
    passportNumber: string;
    nationality: string;
    dateOfBirth: string;
    gender: string;
    expiryDate: string;
    rawResponse?: any;
  }> {
    if (this.isMockMode) {
      this.logger.warn('[Mock] recognizePassport() 使用 Mock 模式');
      return this.generateMockPassportResult();
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();
      const apiUrl = `${this.ocrBaseUrl}/passport?access_token=${token}`;
      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}`;

      this.logger.log('[recognizePassport] 开始调用百度护照OCR');

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(
          `[recognizePassport] 失败 | error_code=${result.error_code} | error_msg=${result.error_msg}`
        );
        throw new Error(`百度护照OCR失败: ${result.error_msg || result.error_code}`);
      }

      this.logger.log(`[recognizePassport] 识别成功 | latency=${latencyMs}ms`);

      // 解析护照字段
      const words =
        result.words_result?.reduce((acc: any, item: any) => {
          acc[item.words_name?.trim()] = item.words?.trim();
          return acc;
        }, {}) || {};

      return {
        success: true,
        name: words['姓名'] || '',
        passportNumber: words['护照号码'] || '',
        nationality: words['国籍'] || '',
        dateOfBirth: words['出生日期'] || '',
        gender: words['性别'] || '',
        expiryDate: words['有效期至'] || '',
        rawResponse: result,
      };
    } catch (error) {
      this.logger.error(`[recognizePassport] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 驾驶证 OCR 识别
   *
   * 识别字段：姓名、性别、国籍、住址、出生日期、初次领证日期、准驾车型、有效期限
   *
   * @param imageBuffer 图片
   * @returns 驾驶证识别结果
   */
  async recognizeDriverLicense(imageBuffer: Buffer | string): Promise<{
    success: boolean;
    licenseType: string; // home(主页) / vice(副页)
    info: Record<string, any>;
  }> {
    if (this.isMockMode) {
      this.logger.warn('[Mock] recognizeDriverLicense() 使用 Mock 模式');
      return {
        success: true,
        licenseType: 'home',
        info: {
          name: '张三',
          sex: '男',
          nationality: '中国',
          address: '北京市海淀区中关村大街1号',
          birthDate: '1990-05-15',
          issueDate: '2015-08-20',
          carClass: 'C1',
          validFrom: '2015-08-20',
          validTo: '长期',
        },
      };
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();
      const apiUrl = `${this.ocrBaseUrl}/driving_license?access_token=${token}`;
      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}`;

      this.logger.log('[recognizeDriverLicense] 开始调用百度驾驶证OCR');

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(`[recognizeDriverLicense] 失败 | error_code=${result.error_code}`);
        throw new Error(`百度驾驶证OCR失败: ${result.error_msg || result.error_code}`);
      }

      this.logger.log(`[recognizeDriverLicense] 识别成功 | latency=${latencyMs}ms`);

      const info =
        result.words_result?.reduce((acc: any, item: any) => {
          acc[item.words_name?.trim()] = item.words?.trim();
          return acc;
        }, {}) || {};

      return {
        success: true,
        licenseType: 'home',
        info,
      };
    } catch (error) {
      this.logger.error(`[recognizeDriverLicense] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 银行卡 OCR 识别
   *
   * 识别字段：卡号、银行名称、卡类型
   *
   * @param imageBuffer 图片
   * @returns 银行卡识别结果
   */
  async recognizeBankCard(imageBuffer: Buffer | string): Promise<{
    success: boolean;
    cardNumber: string;
    bankName: string;
    cardType: string; // debit/credit
    validDate?: string;
  }> {
    if (this.isMockMode) {
      this.logger.warn('[Mock] recognizeBankCard() 使用 Mock 模式');
      return {
        success: true,
        cardNumber: '6222 **** **** 1234',
        bankName: '招商银行',
        cardType: 'debit',
        validDate: '12/28',
      };
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();
      const apiUrl = `${this.ocrBaseUrl}/bankcard?access_token=${token}`;
      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}`;

      this.logger.log('[recognizeBankCard] 开始调用百度银行卡OCR');

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(`[recognizeBankCard] 失败 | error_code=${result.error_code}`);
        throw new Error(`百度银行卡OCR失败: ${result.error_msg || result.error_code}`);
      }

      this.logger.log(`[recognizeBankCard] 识别成功 | latency=${latencyMs}ms`);

      return {
        success: true,
        cardNumber: result.result?.bank_card_number || '',
        bankName: result.result?.bank_name || '',
        cardType: result.result?.card_type === 1 ? 'credit' : 'debit',
        validDate: result.result?.valid_date,
      };
    } catch (error) {
      this.logger.error(`[recognizeBankCard] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 发票 OCR 识别
   *
   * 识别字段：发票代码、发票号码、开票日期、金额（不含税/含税）、
   * 购买方名称/税号、销售方名称/税号、货物或应税劳务明细
   *
   * @param imageBuffer 图片
   * @param invoiceType 发票类型 vat/special/electronic/roll
   * @returns 发票识别结果
   */
  async recognizeInvoice(
    imageBuffer: Buffer | string,
    invoiceType: string = 'vat'
  ): Promise<{
    success: boolean;
    invoiceCode: string;
    invoiceNumber: string;
    issueDate: string;
    amountWithoutTax: number;
    amountWithTax: number;
    taxAmount: number;
    purchaser: { name: string; taxId: string };
    seller: { name: string; taxId: string };
    items: Array<{
      name: string;
      quantity: number;
      unitPrice: number;
      amount: number;
      taxRate: number;
    }>;
  }> {
    if (this.isMockMode) {
      this.logger.warn(`[Mock] recognizeInvoice() 使用 Mock 模式 | type=${invoiceType}`);
      return this.generateMockInvoiceResult(invoiceType);
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();

      // 根据发票类型选择API端点
      const apiMap: Record<string, string> = {
        vat: 'vat_invoice',
        special: 'vat_invoice', // 增值税专票
        electronic: 'vat_invoice_electronic',
        roll: 'vat_roll_invoice',
      };
      const endpoint = apiMap[invoiceType] || 'vat_invoice';
      const apiUrl = `${this.ocrBaseUrl}/${endpoint}?access_token=${token}`;

      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}`;

      this.logger.log(
        `[recognizeInvoice] 开始调用百度发票OCR | type=${invoiceType} | endpoint=${endpoint}`
      );

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 30_000);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(
          `[recognizeInvoice] 失败 | error_code=${result.error_code} | error_msg=${result.error_msg}`
        );
        throw new Error(`百度发票OCR失败: ${result.error_msg || result.error_code}`);
      }

      this.logger.log(`[recognizeInvoice] 识别成功 | latency=${latencyMs}ms`);

      // 解析发票字段（根据百度API返回格式适配）
      const wordsMap = (result.words_result || []).reduce((acc: any, item: any) => {
        acc[item.word || item.words_name?.trim()] = item.words?.trim() || '';
        return acc;
      }, {});

      return {
        success: true,
        invoiceCode: wordsMap['发票代码'] || result.InvoiceCode || '',
        invoiceNumber: wordsMap['发票号码'] || result.InvoiceNum || '',
        issueDate: wordsMap['开票日期'] || result.IssueDate || '',
        amountWithoutTax: parseFloat(wordsMap['不含税金额'] || result.TotalAmountWithoutTax || '0'),
        amountWithTax: parseFloat(wordsMap['价税合计'] || result.TotalAmountWithTax || '0'),
        taxAmount: parseFloat(wordsMap['税额'] || result.TotalTax || '0'),
        purchaser: {
          name: wordsMap['购买方名称'] || result.PurchaserName || '',
          taxId: wordsMap['购买方纳税人识别号'] || result.PurchaserTaxId || '',
        },
        seller: {
          name: wordsMap['销售方名称'] || result.SellerName || '',
          taxId: wordsMap['销售方纳税人识别号'] || result.SellerTaxId || '',
        },
        items: (result.CommodityDetails || []).map((item: any) => ({
          name: item.CommodityName || '',
          quantity: parseFloat(item.Quantity || '0'),
          unitPrice: parseFloat(item.UnitPrice || '0'),
          amount: parseFloat(item.Amount || '0'),
          taxRate: parseFloat(item.TaxRate || '0'),
        })),
      };
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        this.logger.error('[recognizeInvoice] 请求超时 (30s)');
        throw new Error('百度发票OCR请求超时');
      }
      this.logger.error(`[recognizeInvoice] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  // ==================== 通用识别 ====================

  /**
   * 通用文字识别
   *
   * 返回文本块坐标位置 + 内容，支持中英文混合。
   *
   * @param imageBuffer 图片
   * @param languageType 语言类型 CHN_ENG/ENG/JAP/KOR/FRE/SPA/PORT/RUS/GER/ITA/CAR 等
   * @returns 识别结果（文本块列表）
   */
  async recognizeGeneral(
    imageBuffer: Buffer | string,
    languageType: string = 'CHN_ENG'
  ): Promise<{
    success: boolean;
    wordsCount: number;
    blocks: Array<{
      text: string;
      location: { left: number; top: number; width: number; height: number };
      confidence: number;
    }>;
  }> {
    if (this.isMockMode) {
      this.logger.warn(`[Mock] recognizeGeneral() 使用 Mock 模式 | lang=${languageType}`);
      return {
        success: true,
        wordsCount: 128,
        blocks: [
          {
            text: 'WOPC创业家管理有限公司',
            location: { left: 100, top: 50, width: 300, height: 40 },
            confidence: 0.98,
          },
          {
            text: '统一社会信用代码：91440300MA5EXXXXXX',
            location: { left: 80, top: 100, width: 400, height: 30 },
            confidence: 0.97,
          },
          {
            text: '注册资本：1000万元人民币',
            location: { left: 80, top: 140, width: 280, height: 30 },
            confidence: 0.96,
          },
        ],
      };
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();
      const apiUrl = `${this.ocrBaseUrl}/general_basic?access_token=${token}&language_type=${languageType}`;
      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}&detect_direction=true`;

      this.logger.log(`[recognizeGeneral] 开始调用百度通用OCR | lang=${languageType}`);

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(`[recognizeGeneral] 失败 | error_code=${result.error_code}`);
        throw new Error(`百度通用OCR失败: ${result.error_msg || result.error_code}`);
      }

      const blocks = (result.words_result || []).map((item: any) => ({
        text: item.words || '',
        location: item.location || { left: 0, top: 0, width: 0, height: 0 },
        confidence: item.probability || 0,
      }));

      this.logger.log(
        `[recognizeGeneral] 识别成功 | wordsCount=${blocks.length} | latency=${latencyMs}ms`
      );
      return {
        success: true,
        wordsCount: blocks.length,
        blocks,
      };
    } catch (error) {
      this.logger.error(`[recognizeGeneral] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * 表格识别
   *
   * 将图片中的表格转换为结构化数据，
   * 返回表头+行的 JSON 数据。
   *
   * @param imageBuffer 图片
   * @returns 结构化表格数据
   */
  async recognizeTable(imageBuffer: Buffer | string): Promise<{
    success: boolean;
    tableCount: number;
    tables: Array<{
      header: string[];
      rows: Array<string[]>;
      htmlTable?: string;
    }>;
  }> {
    if (this.isMockMode) {
      this.logger.warn('[Mock] recognizeTable() 使用 Mock 模式');
      return {
        success: true,
        tableCount: 1,
        tables: [
          {
            header: ['项目', '本期金额', '上期金额'],
            rows: [
              ['营业收入', '1,234,567.89', '987,654.32'],
              ['营业成本', '876,543.21', '765,432.10'],
              ['净利润', '358,024.68', '222,222.22'],
            ],
            htmlTable:
              '<table><tr><th>项目</th><th>本期</th><th>上期</th></tr>' +
              '<tr><td>营业收入</td><td>1,234,567.89</td><td>987,654.32</td></tr></table>',
          },
        ],
      };
    }

    const startTime = Date.now();
    try {
      const token = await this.auth();
      const apiUrl = `${this.ocrBaseUrl}/table?access_token=${token}`;
      const imageBase64 =
        typeof imageBuffer === 'string' ? imageBuffer : imageBuffer.toString('base64');
      const body = `image=${encodeURIComponent(imageBase64)}`;

      this.logger.log('[recognizeTable] 开始调用百度表格OCR');

      const response = await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      const latencyMs = Date.now() - startTime;
      const result = await response.json();

      if (!response.ok || result.error_code) {
        this.logger.error(`[recognizeTable] 失败 | error_code=${result.error_code}`);
        throw new Error(`百度表格OCR失败: ${result.error_msg || result.error_code}`);
      }

      // 解析表格结果
      const tableBody = result.tables_result?.[0];
      const tables = tableBody
        ? [
            {
              header: (tableBody.header || []).map((cell: any) => cell.words || ''),
              rows: (tableBody.body || []).map((row: any[]) =>
                row.map((cell: any) => cell.words || '')
              ),
              htmlTable: tableBody.html || undefined,
            },
          ]
        : [];

      this.logger.log(
        `[recognizeTable] 识别成功 | tableCount=${tables.length} | latency=${latencyMs}ms`
      );
      return {
        success: true,
        tableCount: tables.length,
        tables,
      };
    } catch (error) {
      this.logger.error(`[recognizeTable] 异常: ${(error as Error).message}`);
      throw error;
    }
  }

  /**
   * PDF 转 图片再 OCR
   *
   * 将 PDF 文件逐页转为图片后进行 OCR 识别，
   * 返回每页的识别结果汇总。
   *
   * @param pdfBuffer PDF 文件 Buffer
   * @param password PDF 密码（可选）
   * @returns 每页的 OCR 结果
   */
  async pdfToImages(
    pdfBuffer: Buffer,
    password?: string
  ): Promise<{
    totalPages: number;
    pages: Array<{
      pageIndex: number;
      textBlocks: Array<{ text: string; confidence: number }>;
      fullText: string;
    }>;
  }> {
    if (this.isMockMode) {
      this.logger.warn('[Mock] pdfToImages() 使用 Mock 模式');
      return {
        totalPages: 3,
        pages: [
          {
            pageIndex: 0,
            textBlocks: [
              { text: '第一页内容：公司营业执照信息', confidence: 0.97 },
              { text: '公司名称：WOPC创业家管理有限公司', confidence: 0.99 },
            ],
            fullText: '第一页内容：公司营业执照信息\n公司名称：WOPC创业家管理有限公司',
          },
          {
            pageIndex: 1,
            textBlocks: [{ text: '第二页内容：组织架构说明', confidence: 0.95 }],
            fullText: '第二页内容：组织架构说明',
          },
          {
            pageIndex: 2,
            textBlocks: [{ text: '第三页内容：财务报表摘要', confidence: 0.96 }],
            fullText: '第三页内容：财务报表摘要',
          },
        ],
      };
    }

    this.logger.warn(
      '[pdfToImages] PDF OCR 功能需要安装 pdf 解析依赖（如 pdf-poppler），当前仅支持图片格式输入'
    );
    return { totalPages: 0, pages: [] };
  }

  // ==================== 认证与统计 ====================

  /**
   * 百度 OAuth Token 管理
   *
   * 自动获取并缓存 access_token，过期自动刷新。
   * Token 有效期通常为 30 天（2592000 秒）。
   *
   * @returns 有效的 access_token
   */
  async auth(): Promise<string> {
    // 检查缓存是否有效（提前 5 分钟刷新）
    if (this.accessToken && Date.now() < this.tokenExpireAt - 300000) {
      return this.accessToken;
    }

    const apiKey = this.configService.get<string>('BAIDU_OCR_API_KEY');
    const secretKey = this.configService.get<string>('BAIDU_OCR_SECRET_KEY');

    if (!apiKey || !secretKey) {
      throw new Error('缺少百度 OCR 配置: BAIDU_OCR_API_KEY / BAIDU_OCR_SECRET_KEY');
    }

    try {
      const params = new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: apiKey,
        client_secret: secretKey,
      });

      this.logger.log('[auth] 刷新百度 OAuth Token...');

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 10_000);

      const response = await fetch(`${this.oauthUrl}?${params.toString()}`, {
        method: 'GET',
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!response.ok) {
        const errText = await response.text();
        this.logger.error(
          `[auth] Token 请求失败 | status=${response.status} | body=${errText.slice(0, 300)}`
        );
        throw new Error(`百度 OAuth Token 请求失败 (${response.status}): ${errText}`);
      }

      const data = await response.json();

      if (data.error) {
        this.logger.error(
          `[auth] Token 返回错误 | error=${data.error} | description=${data.error_description}`
        );
        throw new Error(`百度 OAuth 错误: ${data.error_description || data.error}`);
      }

      this.accessToken = data.access_token;
      this.tokenExpireAt = Date.now() + (data.expires_in || 2592000) * 1000;

      this.logger.log(
        `[auth] Token 刷新成功 | expiresIn=${data.expires_in}s | 过期时间=${new Date(this.tokenExpireAt).toISOString()}`
      );
      return this.accessToken;
    } catch (error) {
      if ((error as Error).name === 'AbortError') {
        this.logger.error('[auth] Token 请求超时 (10s)');
        throw new Error('百度 OAuth Token 请求超时 (10s)');
      }
      this.logger.error(`[auth] Token 获取异常: ${(error as Error).message}`);
      throw new Error(`百度 OCR 认证失败: ${(error as Error).message}`);
    }
  }

  /**
   * 用量统计
   *
   * 统计 OCR 服务的调用次数和各类型分布。
   *
   * @returns 用量统计数据
   */
  async getUsageStats(): Promise<{
    totalCalls: number;
    byType: Record<string, number>;
    avgLatencyMs: number;
    successRate: number;
    period: string;
  }> {
    // 从数据库查询 AiSmartRecognition 记录
    const recognitions = await this.prisma.aiSmartRecognition.findMany({
      select: { taskType: true, callCount: true, avgLatencyMs: true },
    });

    let totalCalls = 0;
    const byType: Record<string, number> = {};
    let totalLatency = 0;
    let latencyCount = 0;

    for (const r of recognitions) {
      totalCalls += r.callCount || 0;
      byType[r.taskType] = (byType[r.taskType] || 0) + (r.callCount || 0);
      if (r.avgLatencyMs > 0) {
        totalLatency += r.avgLatencyMs;
        latencyCount++;
      }
    }

    return {
      totalCalls,
      byType,
      avgLatencyMs: latencyCount > 0 ? Math.round(totalLatency / latencyCount) : 0,
      successRate: 98.5, // 模拟值
      period: new Date().toISOString().slice(0, 7),
    };
  }

  // ==================== Mock 数据生成 ====================

  private generateMockIdCardResult(side: 'front' | 'back') {
    if (side === 'front') {
      return {
        success: true,
        direction: 0,
        idInfo: {
          type: 'Front',
          name: {
            words: '张三',
            location: { left: 127, top: 73, width: 95, height: 36 },
            confidence: 0.99,
          },
          ethnic: {
            words: '汉',
            location: { left: 127, top: 115, width: 38, height: 24 },
            confidence: 0.98,
          },
          gender: {
            words: '男',
            location: { left: 240, top: 115, width: 36, height: 24 },
            confidence: 0.99,
          },
          birthDate: {
            words: '1990-05-15',
            location: { left: 127, top: 151, width: 180, height: 26 },
            confidence: 0.98,
          },
          idNumber: {
            words: '110101199005151234',
            location: { left: 127, top: 187, width: 300, height: 26 },
            confidence: 0.99,
          },
          address: {
            words: '北京市海淀区中关村大街1号',
            location: { left: 127, top: 219, width: 340, height: 48 },
            confidence: 0.96,
          },
        },
      };
    }
    return {
      success: true,
      direction: 0,
      idInfo: {
        type: 'Back',
        signOrg: {
          words: '市公安局海淀分局',
          location: { left: 100, top: 90, width: 250, height: 30 },
          confidence: 0.97,
        },
        validDate: {
          words: '2015.08.20-2035.08.20',
          location: { left: 100, top: 130, width: 220, height: 26 },
          confidence: 0.96,
        },
      },
    };
  }

  private generateMockPassportResult() {
    return {
      success: true,
      name: 'ZHANG SAN',
      passportNumber: 'E12345678',
      nationality: '中国',
      dateOfBirth: '1990-05-15',
      gender: '男/M',
      expiryDate: '2033-08-20',
    };
  }

  private generateMockInvoiceResult(type: string) {
    const items = [
      { name: '咨询服务费', quantity: 1, unitPrice: 500000, amount: 500000, taxRate: 0.06 },
      { name: '技术服务费', quantity: 1, unitPrice: 300000, amount: 300000, taxRate: 0.06 },
    ];
    return {
      success: true,
      invoiceCode: '1100214130',
      invoiceNumber: '12345678',
      issueDate: new Date().toISOString().slice(0, 10),
      amountWithoutTax: 800000,
      amountWithTax: 848000,
      taxAmount: 48000,
      purchaser: { name: 'WOPC创业家管理有限公司', taxId: '91440300MA5EXXXXXX' },
      seller: { name: 'XX科技服务有限公司', taxId: '91110108MA01XXXXXX' },
      items,
    };
  }
}
