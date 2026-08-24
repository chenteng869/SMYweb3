import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  ArrowUpRight,
  ArrowDownLeft,
  RefreshCcw,
  Search,
  Filter,
  Download,
} from 'lucide-react';

const typeConfig: Record<string, { icon: any; color: string; label: string }> = {
  income: { icon: ArrowDownLeft, color: 'bg-green-100 text-green-700', label: '收入' },
  expense: { icon: ArrowUpRight, color: 'bg-red-100 text-red-700', label: '支出' },
  refund: { icon: RefreshCcw, color: 'bg-blue-100 text-blue-700', label: '退款' },
};

const mockPayments = [
  { id: 1, date: '2026-06-22 14:32', type: 'expense', channel: 'USDT-TRC20', amount: -500, currency: 'USDT', status: 'success', relatedTo: '订单 #WO20260622001' },
  { id: 2, date: '2026-06-18 11:21', type: 'expense', channel: 'USDT-TRC20', amount: -50, currency: 'USDT', status: 'success', relatedTo: 'DVC充值5000' },
  { id: 3, date: '2026-06-15 09:00', type: 'income', channel: '佣金系统', amount: 150, currency: 'USDT', status: 'success', relatedTo: '团队佣金(6月)' },
  { id: 4, date: '2026-06-10 15:30', type: 'refund', channel: '银行卡', amount: 100, currency: 'USDT', status: 'success', relatedTo: '退款 #WO20260615005' },
  { id: 5, date: '2026-06-05 10:00', type: 'expense', channel: 'USDT-TRC20', amount: -2000, currency: 'USDT', status: 'success', relatedTo: '企业版年费' },
  { id: 6, date: '2026-06-01 08:45', type: 'income', channel: '邀请奖励', amount: 50, currency: 'USDT', status: 'success', relatedTo: '推荐新会员' },
  { id: 7, date: '2026-05-28 14:00', type: 'expense', channel: 'USDT-TRC20', amount: -30, currency: 'USDT', status: 'pending', relatedTo: 'DID注册费' },
];

export default function Payments() {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('全部');

  const filtered = mockPayments.filter((p) => {
    const matchSearch = p.relatedTo.toLowerCase().includes(search.toLowerCase()) || p.channel.includes(search);
    const matchType = typeFilter === '全部' || p.type === typeFilter;
    return matchSearch && matchType;
  });

  // 统计
  const totalIncome = mockPayments.filter(p => p.type === 'income').reduce((s, p) => s + Math.abs(p.amount), 0);
  const totalExpense = mockPayments.filter(p => p.type === 'expense').reduce((s, p) => s + Math.abs(p.amount), 0);

  return (
    <div className="space-y-6 max-w-5xl">
      <h2 className="text-xl font-bold">支付记录</h2>

      {/* 统计卡片 */}
      <div className="grid grid-cols-3 gap-4">
        <StatCard label="总收入" value={`$${totalIncome.toLocaleString()}`} color="text-green-600" icon={ArrowDownLeft} />
        <StatCard label="总支出" value={`$${totalExpense.toLocaleString()}`} color="text-red-600" icon={ArrowUpRight} />
        <StatCard label="净额" value={`$${(totalIncome - totalExpense).toLocaleString()}`} color={totalIncome >= totalExpense ? 'text-blue-600' : 'text-red-600'} icon={RefreshCcw} />
      </div>

      {/* 筛选 */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {['全部', 'income', 'expense', 'refund'].map((t) => (
            <Button key={t} variant={typeFilter === t ? 'default' : 'outline'} size="sm" onClick={() => setTypeFilter(t)} className="whitespace-nowrap">
              {t === '全部' ? t : (typeConfig[t]?.label || t)}
            </Button>
          ))}
        </div>
        <div className="relative sm:max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索渠道或关联..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {/* 流水表格 */}
      <Card>
        <CardContent className="p-0">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-accent/30">
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">时间</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">类型</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden md:table-cell">渠道</th>
                <th className="text-right py-3 px-4 font-medium text-muted-foreground">金额</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">关联</th>
                <th className="text-left py-3 px-4 font-medium text-muted-foreground">状态</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const tc = typeConfig[p.type] || typeConfig.expense;
                const TcIcon = tc.icon;
                return (
                  <tr key={p.id} className="border-b border-border last:border-0 hover:bg-accent/30 transition-colors">
                    <td className="py-3 px-4 text-muted-foreground whitespace-nowrap">{p.date}</td>
                    <td className="py-3 px-4">
                      <Badge className={`${tc.color} text-xs border-0`}>
                        <TcIcon className="w-3 h-3 mr-0.5" />{tc.label}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">{p.channel}</td>
                    <td className={`py-3 px-4 text-right font-semibold whitespace-nowrap ${p.amount > 0 ? 'text-green-600' : 'text-red-600'}`}>
                      {p.amount > 0 ? '+' : ''}{p.amount} {p.currency}
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell text-muted-foreground">{p.relatedTo}</td>
                    <td className="py-3 px-4">
                      <Badge variant={p.status === 'success' ? 'secondary' : 'outline'} className={p.status !== 'success' ? 'border-yellow-300 text-yellow-700' : ''}>
                        {p.status === 'success' ? '成功' : '处理中'}
                      </Badge>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <div className="flex justify-between items-center">
        <span className="text-sm text-muted-foreground">共 {filtered.length} 条记录</span>
        <Button variant="outline" size="sm"><Download className="w-4 h-4 mr-1" /> 导出CSV</Button>
      </div>
    </div>
  );
}

function StatCard({ label, value, color, icon: Icon }: { label: string; value: string; color: string; icon: any }) {
  return (
    <Card>
      <CardContent className="pt-5 pb-4">
        <div className="flex items-center gap-2 text-muted-foreground mb-1">
          <Icon className="w-4 h-4" /><span className="text-xs">{label}</span>
        </div>
        <p className={`text-xl font-bold ${color}`}>{value}</p>
      </CardContent>
    </Card>
  );
}
