import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 插入测试业务数据...');

  // ===== 1. 测试用户 =====
  const names = ['张伟', '李娜', '王强', 'Sarah Johnson', '陈明', 'Emma Davis', '赵磊', 'David Wong', '周婷', 'Alex Turner'];
  const users: any[] = [];

  for (let i = 0; i < names.length; i++) {
    try {
      const u = await prisma.user.create({
        data: {
          openId: `openid_test_${i + 1}_${Date.now()}`,
          phone: `+86-138001380${10 + i}`,
          email: `user${i + 1}@test.smyweb3.com`,
          name: names[i],
          avatar: null,
          dlcLevel: [3, 4, 2, 5, 2, 1, 2, 4, 1, 3][i],
          dvcBalance: Math.floor(Math.random() * 50000 * 100) / 100,
          usdtBalance: Math.floor(Math.random() * 10000 * 100) / 100,
          kycStatus: ['verified', 'verified', 'pending', 'verified', 'unverified', 'approved', 'pending', 'verified', 'rejected', 'verified'][i],
          isActive: [true, true, true, true, false, true, true, true, false, true][i],
          isBanned: false,
        },
      });
      users.push(u);
    } catch (e: any) {
      if (e.code === 'P2002') console.log(`  用户 ${names[i]} 已存在`);
      else if (e.code === 'P2003') console.log(`  用户 ${names[i]} 外键约束，跳过`);
    }
  }
  console.log(`✅ 测试用户: ${users.length} 条`);

  // ===== 2. 测试订单 =====
  const orderTypes = ['company_registration', 'bank_account', 'payment_setup', 'compliance', 'tax_filing'];
  const orderStatuses = ['processing', 'new', 'reviewing', 'completed', 'cancelled'];
  const orderTitles = [
    '萨摩亚公司注册', '香港银行开户', 'USDT支付通道接入', '合规审计服务', '年度税务申报',
    'DLC等级升级申请', 'DID身份认证', 'KYC材料提交', '法务合同签署', '视频内容审核',
    '自媒体账号代运营', 'AI名片定制', '区块链存证服务', '跨境收款通道', '商标注册',
    '离岸账户开通', 'VAT税号申请', '知识产权保护', '海外营销推广', '企业秘书服务',
  ];
  let orderCount = 0;
  for (let i = 0; i < 20; i++) {
    try {
      await prisma.order.create({
        data: {
          orderNo: `ORD${Date.now()}${String(i).padStart(4, '0')}`,
          userId: users[Math.floor(Math.random() * Math.max(users.length, 1))]?.id || (i + 1),
          type: orderTypes[i % orderTypes.length],
          title: orderTitles[i] || `${orderTypes[i % orderTypes.length]}服务`,
          amount: Math.floor((Math.random() * 50000 + 1000) * 100) / 100,
          currency: 'USD',
          status: orderStatuses[i % orderStatuses.length],
          progress: orderStatuses[i % orderStatuses.length] === 'completed' ? 100 : Math.floor(Math.random() * 80),
          notes: `测试订单 #${i + 1}`,
          createdAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
          completedAt: orderStatuses[i % orderStatuses.length] === 'completed' ? new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000) : null,
        },
      });
      orderCount++;
    } catch (e: any) {
      if (e.code !== 'P2002' && e.code !== 'P2003') console.log(`  订单${i}: ${e.message?.slice(0, 50)}`);
    }
  }
  console.log(`✅ 测试订单: ${orderCount} 条`);

  // ===== 3. KYC记录 =====
  const kycStatuses = ['pending', 'approved', 'rejected', 'reviewing', 'approved', 'expired'];
  let kycCount = 0;
  for (let i = 0; i < Math.min(users.length, 6); i++) {
    try {
      await prisma.kycRecord.create({
        data: {
          userId: users[i]?.id || (i + 1),
          provider: 'manual',
          kycStatus: kycStatuses[i],
          fullNameEncrypted: `enc:${users[i]?.name || 'Test User'}`,
          documentType: ['passport', 'id_card', 'driver_license', 'passport', 'id_card', 'passport'][i],
          documentNoEncrypted: `enc:DOC${String(i + 1).padStart(6, '0')}`,
          country: ['中国', '中国', '中国', '美国', '英国', '新加坡'][i],
          rejectionReason: i === 2 ? '材料不完整，请补充银行流水' : null,
          reviewedBy: i < 4 ? 1 : null,
        },
      });
      kycCount++;
    } catch {}
  }
  console.log(`✅ KYC记录: ${kycCount} 条`);

  // ===== 4. DID身份 (每个用户最多1个，userId唯一) =====
  let didCount = 0;
  const didStatuses = ['active', 'verified', 'frozen', 'active', 'revoked'];
  for (let i = 0; i < Math.min(users.length, 5); i++) {
    try {
      await prisma.didIdentity.create({
        data: {
          userId: users[i]?.id || (i + 1),
          did: `did:zsdt:U${String(2026000000 + i)}${Date.now().toString(36)}`,
          didMethod: 'zsdt',
          status: didStatuses[i],
          kycStatus: ['verified', 'verified', 'pending', 'verified', 'rejected'][i],
          amlStatus: ['cleared', 'cleared', 'pending', 'cleared', 'suspicious'][i],
          riskLevel: ['low', 'low', 'medium', 'low', 'high'][i],
        },
      });
      didCount++;
    } catch (e: any) {
      if (e.code === 'P2002') console.log(`  DID 用户${i + 1} 已存在`);
      else if (e.code === 'P2003') console.log(`  DID 用户${i + 1} 外键约束`);
    }
  }
  console.log(`✅ DID身份: ${didCount} 条`);

  // ===== 5. 支付渠道配置 (无code字段，用name标识) =====
  const channelData = [
    { name: 'USDT-TRC20', type: 'crypto', feeRate: 0.005, currencies: JSON.stringify(['USDT']), description: 'TRC20链上USDT支付' },
    { name: 'Bank Transfer', type: 'bank_transfer', feeRate: 0.01, currencies: JSON.stringify(['USD', 'EUR', 'CNY']), description: '国际电汇' },
    { name: 'Credit Card', type: 'card', feeRate: 0.025, currencies: JSON.stringify(['USD']), description: '信用卡支付' },
    { name: 'Crypto Pay', type: 'crypto', feeRate: 0.008, currencies: JSON.stringify(['USDT', 'ETH', 'BTC']), description: '多币种加密支付' },
    { name: 'PayPal', type: 'ewallet', feeRate: 0.035, currencies: JSON.stringify(['USD', 'EUR']), description: 'PayPal国际收款' },
  ];
  let chCount = 0;
  for (const ch of channelData) {
    try {
      await prisma.paymentChannel.create({ data: { ...ch, isActive: true } });
      chCount++;
    } catch (e: any) {
      if (e.code === 'P2002') { console.log(`  渠道 ${ch.name} 已存在`); chCount++; }
    }
  }
  console.log(`✅ 支付渠道: ${chCount} 条`);

  // ===== 6. 通知消息 (字段: message非content, read非isRead) =====
  const notifTitles = ['系统公告', '订单更新', 'KYC审核结果', '安全提醒', '新功能上线', '税务提醒', 'DLC升级通知'];
  const notifTypes = ['info', 'success', 'warning', 'error', 'info', 'warning', 'success'];
  let nCount = 0;
  for (let i = 0; i < 15; i++) {
    try {
      await prisma.notification.create({
        data: {
          userId: users[Math.floor(Math.random() * Math.max(users.length, 1))]?.id || null,
          title: notifTitles[i % notifTitles.length],
          message: `这是第 ${i + 1} 条测试通知：${notifTitles[i % notifTitles.length]}详情请查看。`,
          type: notifTypes[i % notifTypes.length],
          read: i > 10,
          actionUrl: i % 3 === 0 ? '/orders/list' : null,
          createdAt: new Date(Date.now() - Math.random() * 7 * 24 * 60 * 60 * 1000),
        },
      });
      nCount++;
    } catch {}
  }
  console.log(`✅ 通知消息: ${nCount} 条`);

  console.log('\n🎉 全部测试数据插入完成！');
}

main()
  .catch((e) => { console.error('❌ 种子失败:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
