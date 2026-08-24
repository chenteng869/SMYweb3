import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class TaxService {
  constructor(private prisma: PrismaService) {}

  async list(query: any) {
    const { search, countryCode, structureType } = query;
    const where: any = {};
    if (search) where.OR = [{ country: { contains: search } }];
    if (countryCode) where.countryCode = countryCode;
    if (structureType) where.structureType = structureType;
    return this.prisma.taxRate.findMany({ where, orderBy: { countryCode: 'asc' } });
  }

  async detail(id: number) {
    return this.prisma.taxRate.findUnique({ where: { id } });
  }

  /** 税务结构目录：按 structureType 去重，附带该结构下已配置的国家/税率列表 */
  async structures() {
    const rows = await this.prisma.taxRate.findMany({ orderBy: { structureType: 'asc' } });
    const map = new Map<string, any[]>();
    for (const r of rows) {
      if (!map.has(r.structureType)) map.set(r.structureType, []);
      map.get(r.structureType)!.push({
        country: r.country,
        countryCode: r.countryCode,
        corporateTax: r.corporateTax,
        vatGst: r.vatGst,
      });
    }
    return Array.from(map.entries()).map(([structureType, countries]) => ({
      structureType,
      countryCount: countries.length,
      countries,
    }));
  }

  async create(data: any) {
    return this.prisma.taxRate.create({
      data: {
        ...data,
        doubleTaxationTreaties: JSON.stringify(data.doubleTaxationTreaties || []),
        effectiveDate: data.effectiveDate || new Date(),
      },
    });
  }

  async update(id: number, data: any) {
    if (data.doubleTaxationTreaties && typeof data.doubleTaxationTreaties !== 'string') {
      data.doubleTaxationTreaties = JSON.stringify(data.doubleTaxationTreaties);
    }
    return this.prisma.taxRate.update({ where: { id }, data });
  }

  async delete(id: number) {
    return this.prisma.taxRate.delete({ where: { id } });
  }

  // 税务计算:简单公式
  calculate(body: {
    revenue: number;
    margin: number;
    structureType: string;
    countryCode: string;
    targetMarket?: string;
  }) {
    const { revenue, margin, structureType, countryCode } = body;
    const rate = this.prisma.taxRate;
    // 实际查询可能异步,这里用静态映射
    const rateMap: any = {
      WS: { corporate: 0, vat: 15 },
      HK: { corporate: 8.25, vat: 0 },
      SG: { corporate: 17, vat: 9 },
      VG: { corporate: 0, vat: 0 },
      KY: { corporate: 0, vat: 0 },
      US: { corporate: 21, vat: 0 },
    };
    const r = rateMap[countryCode] || { corporate: 15, vat: 10 };
    const profit = revenue * (margin / 100);
    const corporateTax = profit * (r.corporate / 100);
    const vat = revenue * (r.vat / 100);
    const totalTax = corporateTax + vat;
    const effectiveRate = revenue > 0 ? (totalTax / revenue) * 100 : 0;
    const baseline = revenue * 0.25; // 假设无优化时税负 25%
    const savings = Math.max(0, baseline - totalTax);
    return {
      revenue,
      margin,
      structureType,
      countryCode,
      corporateTax,
      vat,
      totalTax,
      effectiveRate,
      savings,
    };
  }

  // 报税记录 (使用内存存储，TaxFiling模型暂未迁移到数据库)
  private filings: any[] = [
    {
      id: 1,
      taxType: 'corporate',
      period: '2026-Q1',
      status: 'paid',
      amount: 1500,
      paidAmount: 1500,
      currency: 'USD',
      createdAt: new Date('2026-01-15'),
    },
    {
      id: 2,
      taxType: 'vat',
      period: '2026-Q1',
      status: 'pending',
      amount: 3000,
      paidAmount: 0,
      currency: 'USD',
      createdAt: new Date('2026-04-01'),
    },
    {
      id: 3,
      taxType: 'corporate',
      period: '2025-Q4',
      status: 'paid',
      amount: 1200,
      paidAmount: 1200,
      currency: 'USD',
      createdAt: new Date('2025-10-15'),
    },
    {
      id: 4,
      taxType: 'vat',
      period: '2025-Q4',
      status: 'paid',
      amount: 2800,
      paidAmount: 2800,
      currency: 'USD',
      createdAt: new Date('2026-01-10'),
    },
    {
      id: 5,
      taxType: 'withholding',
      period: '2026-Q1',
      status: 'overdue',
      amount: 500,
      paidAmount: 0,
      currency: 'USD',
      createdAt: new Date('2026-03-31'),
    },
  ];
  private nextId = 6;

  async listFilings(query: any) {
    const { page = 1, pageSize = 20, taxType, status } = query;
    let filtered = [...this.filings];
    if (taxType) filtered = filtered.filter((f: any) => f.taxType === taxType);
    if (status) filtered = filtered.filter((f: any) => f.status === status);
    const total = filtered.length;
    const data = filtered.slice(
      (Number(page) - 1) * Number(pageSize),
      Number(page) * Number(pageSize)
    );
    return { data, total, page: Number(page), pageSize: Number(pageSize) };
  }

  async createFiling(data: any) {
    const newFiling = {
      id: this.nextId++,
      ...data,
      status: data.status || 'pending',
      paidAmount: data.paidAmount || 0,
      createdAt: new Date(),
    };
    this.filings.unshift(newFiling);
    return newFiling;
  }
}
