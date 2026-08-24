import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Receipt,
  Search,
  Filter,
  Eye,
  ChevronRight,
  Clock,
  CheckCircle2,
  XCircle,
  Loader2,
  AlertTriangle,
  ArrowUpDown,
} from 'lucide-react';

const statusTabs = [
  { key: 'all', label: '全部' },
  { key: 'pending_payment', label: '待付款' },
  { key: 'processing', label: '处理中' },
  { key: 'completed', label: '已完成' },
  { key: 'cancelled', label: '已取消' },
  { key: 'after_sale', label: '售后中' },
];

const statusConfig: Record<string, { icon: any; color: string; label: string }> = {
  pending_payment: { icon: Clock, color: 'bg-yellow-100 text-yellow-700', label: '待付款' },
  processing: { icon: Loader2, color: 'bg-blue-100 text-blue-700', label: '处理中' },
  completed: { icon: CheckCircle2, color: 'bg-green-100 text-green-700', label: '已完成' },
  cancelled: { icon: XCircle, color: 'bg-gray-100 text-gray-600', label: '已取消' },
  after_sale: { icon: AlertTriangle, color: 'bg-orange-100 text-orange-700', label: '售后中' },
};

const mockOrders = [
  { id: 1, orderNo: 'WO20260622001', product: 'DLC Gold 升级包', amount: 500, currency: 'USDT', status: 'completed', paymentMethod: 'USDT-TRC20', createdAt: '2026-06-22 14:30' },
  { id: 2, orderNo: 'WO20260621002', product: 'WOPC 企业版年费', amount: 2000, currency: 'USDT', status: 'pending_payment', paymentMethod: '--', createdAt: '2026-06-21 09:15' },
  { id: 3, orderNo: 'WO20260620003', product: 'KYC 认证服务', amount: 50, currency: 'USDT', status: 'processing', paymentMethod: '银行卡', createdAt: '2026-06-20 16:00' },
  { id: 4, orderNo: 'WO20260618004', product: 'DVC 积分充值 5000', amount: 50, currency: 'USDT', status: 'completed', paymentMethod: 'USDT-TRC20', createdAt: '2026-06-18 11:20' },
  { id: 5, orderNo: 'WO20260615005', product: '团队数据分析报告', amount: 100, currency: 'USDT', status: 'cancelled', paymentMethod: '--', createdAt: '2026-06-15 08:45' },
  { id: 6, orderNo: 'WO20260612006', product: 'DID 身份注册', amount: 30, currency: 'USDT', status: 'after_sale', paymentMethod: 'USDT-TRC20', createdAt: '2026-06-12 15:00' },
];

export default function OrderList() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('all');
  const [search, setSearch] = useState('');

  const filtered = mockOrders.filter((o) => {
    const matchTab = activeTab === 'all' || o.status === activeTab;
    const matchSearch = o.orderNo.includes(search) || o.product.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  return (
    <div className="space-y-6 max-w-6xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">订单与支付</h2>
          <p className="text-sm text-muted-foreground">查看订单、支付记录和发票</p>
        </div>
        <div className="flex gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input placeholder="搜索订单号..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9 w-48" />
          </div>
        </div>
      </div>

      {/* 子模块入口 */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { title: '支付记录', desc: '全部收支流水', to: '/orders/payments', active: false },
          { title: '发票管理', desc: '申请/下载发票', to: '/orders/invoices', active: false },
          { title: '退款售后', desc: '申请退换货', to: '#', active: false },
        ].map((item) => (
          <Card key={item.title} className="cursor-pointer hover:border-primary transition-colors" onClick={() => navigate(item.to)}>
            <CardContent className="py-3 px-4 flex items-center justify-between">
              <div>
                <p className="text-sm font-medium">{item.title}</p>
                <p className="text-xs text-muted-foreground">{item.desc}</p>
              </div>
              <ChevronRight className="w-4 h-4 text-muted-foreground" />
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 状态 Tab */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {statusTabs.map((tab) => (
          <Button
            key={tab.key}
            variant={activeTab === tab.key ? 'default' : 'outline'}
            size="sm"
            onClick={() => setActiveTab(tab.key)}
            className="whitespace-nowrap"
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {/* 订单表格 */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Receipt className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">暂无订单记录</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="p-0">
            {/* 移动端卡片视图 */}
            <div className="sm:hidden divide-y divide-border">
              {filtered.map((order) => {
                const sc = statusConfig[order.status];
                const StatusIcon = sc?.icon || Clock;
                return (
                  <div key={order.id} className="p-4 space-y-2" onClick={() => navigate(`/orders/${order.id}`)}>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-muted-foreground">{order.orderNo}</span>
                      <Badge className={`${sc?.color || ''} text-xs border-0`}>
                        <StatusIcon className="w-3 h-3 mr-0.5" />{sc?.label || order.status}
                      </Badge>
                    </div>
                    <p className="font-medium text-sm">{order.product}</p>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-bold text-green-600">${order.amount} {order.currency}</span>
                      <span className="text-xs text-muted-foreground">{order.createdAt.split(' ')[0]}</span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* PC 端表格视图 */}
            <table className="w-full text-sm hidden sm:table">
              <thead>
                <tr className="border-b border-border bg-accent/30">
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">订单号</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">商品/服务</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">金额</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden md:table-cell">支付方式</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">状态</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">创建时间</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">操作</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => {
                  const sc = statusConfig[order.status];
                  const StatusIcon = sc?.icon || Clock;
                  return (
                    <tr key={order.id} className="border-b border-border last:border-0 hover:bg-accent/30 transition-colors">
                      <td className="py-3 px-4 font-mono text-xs text-muted-foreground">{order.orderNo}</td>
                      <td className="py-3 px-4 font-medium">{order.product}</td>
                      <td className="py-3 px-4 text-right font-semibold text-green-600">${order.amount} {order.currency}</td>
                      <td className="py-3 px-4 text-muted-foreground hidden md:table-cell">{order.paymentMethod}</td>
                      <td className="py-3 px-4">
                        <Badge className={`${sc?.color || ''} text-xs border-0`}>
                          <StatusIcon className="w-3 h-3 mr-0.5" />{sc?.label || order.status}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-muted-foreground hidden lg:table-cell">{order.createdAt}</td>
                      <td className="py-3 px-4 text-right">
                        <Button variant="ghost" size="sm" className="h-7" onClick={() => navigate(`/orders/${order.id}`)}>
                          <Eye className="w-4 h-4 mr-1" />详情
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
