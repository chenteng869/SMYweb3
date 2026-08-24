import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class ServicesCatalogService {
  constructor(private prisma: PrismaService) {}

  /** 表为空时补一批种子数据，source 语义同 DiscoverContent：为接入真实运营目录预留 */
  private async ensureSeed() {
    const count = await this.prisma.serviceCatalogItem.count();
    if (count > 0) return;
    const seed = [
      {
        type: 'package',
        title: '萨摩亚 SPV 公司注册套餐',
        description: '含银行开户+税务筹划，一站式服务，3 个工作日完成',
        price: 899,
        category: '公司注册',
      },
      {
        type: 'package',
        title: '香港银行开户套餐',
        description: '远程视频开户，7 天下户',
        price: 1200,
        category: '银行开户',
      },
      {
        type: 'package',
        title: '全球支付通道接入',
        description: '多币种、低费率、T+0 结算',
        price: 0,
        category: '支付',
      },
      {
        type: 'required_document',
        title: '身份证明文件',
        description: '护照或身份证扫描件（彩色）',
      },
      {
        type: 'required_document',
        title: '地址证明',
        description: '近 3 个月内的水电账单或银行对账单',
      },
      {
        type: 'required_document',
        title: '股东/董事信息表',
        description: '公司注册所需的股东、董事身份信息',
      },
      {
        type: 'faq',
        title: 'SPV 公司注册需要多久？',
        description: '正常情况下 3 个工作日完成注册，加急服务 1 个工作日。',
      },
      {
        type: 'faq',
        title: '银行开户失败怎么办？',
        description: '可联系专属顾问重新预约，或更换合作银行渠道。',
      },
      {
        type: 'faq',
        title: '税务筹划是否合法合规？',
        description: '所有方案均基于当地法律法规设计，由持牌税务顾问审核。',
      },
      {
        type: 'bank_mode',
        title: '远程视频开户',
        description: '无需到店，全程视频验证，适合海外用户',
      },
      {
        type: 'bank_mode',
        title: '线下柜台开户',
        description: '需本人到店，适合有当地行程安排的用户',
      },
      {
        type: 'partner_bank',
        title: 'DBS 星展银行',
        description: '新加坡合作银行，支持多币种账户',
      },
      {
        type: 'partner_bank',
        title: 'HSBC 汇丰银行',
        description: '香港合作银行，全球分支网络广泛',
      },
    ];
    await this.prisma.serviceCatalogItem.createMany({ data: seed as any });
  }

  private async listByType(type: string) {
    await this.ensureSeed();
    return this.prisma.serviceCatalogItem.findMany({
      where: { type, isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  packages() {
    return this.listByType('package');
  }

  documents() {
    return this.listByType('required_document');
  }

  faqs() {
    return this.listByType('faq');
  }

  bankModes() {
    return this.listByType('bank_mode');
  }

  partnerBanks() {
    return this.listByType('partner_bank');
  }
}
