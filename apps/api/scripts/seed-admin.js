const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');

const p = new PrismaClient();

async function main() {
  const hash = await bcrypt.hash('admin123', 12);

  // 创建角色
  const superRole = await p.adminRole.upsert({
    where: { code: 'super_admin' },
    update: {},
    create: { code: 'super_admin', name: '超级管理员', permissions: JSON.stringify(['*']) }
  });
  const opRole = await p.adminRole.upsert({
    where: { code: 'operator' },
    update: {},
    create: { code: 'operator', name: '运营员', permissions: JSON.stringify(['users.read','orders.read','payments.read']) }
  });
  const auditRole = await p.adminRole.upsert({
    where: { code: 'auditor' },
    update: {},
    create: { code: 'auditor', name: '审计员', permissions: JSON.stringify(['audit.read','logs.read']) }
  });

  // 创建三个演示账号
  const users = [];
  for (const [username, name, roleId] of [
    ['admin', '系统管理员', superRole.id],
    ['operator', '运营专员', opRole.id],
    ['auditor', '审计专员', auditRole.id],
  ]) {
    const u = await p.adminUser.upsert({
      where: { username },
      update: { password: hash, isActive: true },
      create: { username, password: hash, name, email: `${username}@wopc.samoa`, roleId, isActive: true }
    });
    users.push({ id: u.id, username, name });
  }

  console.log(JSON.stringify({ status: 'ok', accounts: users }));
}

main()
  .then(() => p.$disconnect())
  .catch(e => { console.error(e); process.exit(1); });
