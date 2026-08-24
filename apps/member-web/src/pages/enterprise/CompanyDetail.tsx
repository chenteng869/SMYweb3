import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Building2,
  ArrowLeft,
  User,
  Users,
  Landmark,
  ShieldCheck,
  History,
  Edit,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
} from 'lucide-react';

// 模拟公司详情数据
const mockCompany = {
  id: 1,
  name: '太初合一科技有限公司',
  type: '有限责任公司',
  regNumber: '91440300MA5HXXXXXX',
  status: 'active',
  capital: '1000万 CNY',
  registeredAt: '2024-03-15',
  address: '深圳市南山区科技园南区深南大道9966号威盛科技大厦18层',
  director: { name: '陈腾太初', idType: '身份证', idNo: '440***********1234', phone: '138****8888' },
  shareholders: [
    { name: '陈腾太初', ratio: 60, amount: '600万', type: '自然人' },
    { name: 'WOPC Foundation', ratio: 30, amount: '300万', type: '机构' },
    { name: '员工持股平台', ratio: 10, amount: '100万', type: '有限合伙' },
  ],
  banks: [
    { bankName: '中国银行深圳分行', account: '**** **** **** 8888', currency: 'CNY', isDefault: true },
    { bankName: '汇丰银行香港', account: '**** **** **** 6666', currency: 'USD', isDefault: false },
  ],
  compliance: [
    { item: '营业执照年检', status: 'passed', date: '2025-04-15' },
    { item: '税务登记', status: 'passed', date: '2024-03-20' },
    { item: '银行开户许可', status: 'passed', date: '2024-04-01' },
    { item: '行业资质认证', status: 'pending', date: '--' },
  ],
  logs: [
    { action: '公司注册', date: '2024-03-15', operator: '系统' },
    { action: '绑定银行账户', date: '2024-04-01', operator: '陈腾太初' },
    { action: '法人变更', date: '2024-09-10', operator: '管理员' },
    { action: '增资变更(500→1000万)', date: '2025-02-28', operator: '管理员' },
  ],
};

export default function CompanyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-5xl">
      {/* 返回 + 标题 */}
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5" />
        </Button>
        <div>
          <h2 className="text-xl font-bold">{mockCompany.name}</h2>
          <p className="text-sm text-muted-foreground">{mockCompany.regNumber}</p>
        </div>
        <Badge className={`ml-auto ${mockCompany.status === 'active' ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'}`}>
          {mockCompany.status === 'active' ? '✅ 正常运营' : '⏳ 审核中'}
        </Badge>
      </div>

      {/* Tab 切换 */}
      <Tabs defaultValue="basic" className="w-full">
        <TabsList className="grid w-full grid-cols-5 lg:w-auto lg:inline-grid">
          <TabsTrigger value="basic"><Building2 className="w-4 h-4 mr-1 hidden sm:inline" />基本信息</TabsTrigger>
          <TabsTrigger value="director"><User className="w-4 h-4 mr-1 hidden sm:inline" />董事</TabsTrigger>
          <TabsTrigger value="shareholders"><Users className="w-4 h-4 mr-1 hidden sm:inline" />股东</TabsTrigger>
          <TabsTrigger value="banks"><Landmark className="w-4 h-4 mr-1 hidden sm:inline" />银行账户</TabsTrigger>
          <TabsTrigger value="logs"><History className="w-4 h-4 mr-1 hidden sm:inline" />变更日志</TabsTrigger>
        </TabsList>

        {/* 基本信息 Tab */}
        <TabsContent value="basic">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>基本信息</CardTitle>
              <Button variant="outline" size="sm"><Edit className="w-4 h-4 mr-1" />编辑</Button>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <DetailField label="公司全称" value={mockCompany.name} />
                <DetailField label="公司类型" value={mockCompany.type} />
                <DetailField label="统一社会信用代码" value={mockCompany.regNumber} />
                <DetailField label="注册资本" value={mockCompany.capital} />
                <DetailField label="成立日期" value={mockCompany.registeredAt} />
                <DetailField label="注册地址" value={mockCompany.address} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 董事 Tab */}
        <TabsContent value="director">
          <Card>
            <CardHeader><CardTitle>法定代表人 / 董事</CardTitle></CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <DetailField label="姓名" value={mockCompany.director.name} />
                <DetailField label="证件类型" value={mockCompany.director.idType} />
                <DetailField label="证件号码" value={mockCompany.director.idNo} />
                <DetailField label="联系电话" value={mockCompany.director.phone} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 股东 Tab */}
        <TabsContent value="shareholders">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>股东信息</CardTitle>
              <Button variant="outline" size="sm"><Plus className="w-4 h-4 mr-1" />添加股东</Button>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b border-border"><th className="text-left py-2 pr-4 font-medium text-muted-foreground">姓名/名称</th><th className="text-left py-2 pr-4 font-medium text-muted-foreground">类型</th><th className="text-right py-2 pr-4 font-medium text-muted-foreground">出资额</th><th className="text-right py-2 font-medium text-muted-foreground">持股比例</th></tr></thead>
                  <tbody>
                    {mockCompany.shareholders.map((sh, i) => (
                      <tr key={i} className="border-b border-border last:border-0 hover:bg-accent/50">
                        <td className="py-3 pr-4 font-medium">{sh.name}</td>
                        <td className="py-3 pr-4 text-muted-foreground">{sh.type}</td>
                        <td className="py-3 pr-4 text-right">{sh.amount}</td>
                        <td className="py-3 text-right font-medium text-primary">{sh.ratio}%</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 银行账户 Tab */}
        <TabsContent value="banks">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>关联银行账户</CardTitle>
              <Button size="sm"><Plus className="w-4 h-4 mr-1" />添加账户</Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {mockCompany.banks.map((bank, i) => (
                  <div key={i} className="flex items-center justify-between p-4 rounded-lg border border-border">
                    <div className="flex items-center gap-3">
                      <Landmark className="w-8 h-8 text-muted-foreground p-1.5 rounded bg-accent" />
                      <div>
                        <p className="font-medium text-sm">{bank.bankName}</p>
                        <p className="text-xs text-muted-foreground">{bank.account} · {bank.currency}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {bank.isDefault && <Badge className="bg-green-100 text-green-700 text-xs">默认</Badge>}
                      <Button variant="outline" size="sm">管理</Button>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* 变更日志 Tab */}
        <TabsContent value="logs">
          <Card>
            <CardHeader><CardTitle>变更日志</CardTitle></CardHeader>
            <CardContent>
              <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-1 before:bottom-1 before:w-px before:bg-border">
                {mockCompany.logs.map((log, i) => (
                  <div key={i} className="relative flex gap-4 before:absolute before:-left-6 before:top-1.5 before:w-3 before:h-3 before:rounded-full before:bg-background before:border-2 before:border-primary">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{log.action}</p>
                      <p className="text-xs text-muted-foreground mt-0.5">{log.date} · 操作人: {log.operator}</p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-medium">{value}</p>
    </div>
  );
}
