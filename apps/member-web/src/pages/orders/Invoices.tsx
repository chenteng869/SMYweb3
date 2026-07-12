import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  FileText,
  Plus,
  Search,
  Download,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';

const statusMap: Record<string, { icon: any; color: string; label: string }> = {
  pending: { icon: Clock, color: 'bg-yellow-100 text-yellow-700', label: '待开票' },
  processing: { icon: Send, color: 'bg-blue-100 text-blue-700', label: '处理中' },
  completed: { icon: CheckCircle2, color: 'bg-green-100 text-green-700', label: '已开具' },
  failed: { icon: XCircle, color: 'bg-red-100 text-red-700', label: '失败' },
};

const mockInvoices = [
  { id: 1, invoiceNo: 'INV-2026-001', orderNo: 'WO20260622001', amount: 500, currency: 'USDT', title: 'DLC Gold 升级包', status: 'completed', issuedAt: '2026-06-23', downloaded: true },
  { id: 2, invoiceNo: 'INV-2026-002', orderNo: 'WO20260621002', amount: 2000, currency: 'USDT', title: 'WOPC 企业版年费', status: 'pending', issuedAt: '--', downloaded: false },
  { id: 3, invoiceNo: 'INV-2026-003', orderNo: 'WO20260618004', amount: 50, currency: 'USDT', title: 'DVC 积分充值 5000', status: 'processing', issuedAt: '2026-06-19', downloaded: false },
];

export default function Invoices() {
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');

  function handleApply(e: React.FormEvent) {
    e.preventDefault();
    setShowForm(false);
    toast.success('演示模式：发票申请已提交');
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">发票管理</h2>
          <p className="text-sm text-muted-foreground">申请和下载电子发票</p>
        </div>
        <Button onClick={() => setShowForm(!showForm)}>
          <Plus className="w-4 h-4 mr-1" /> {showForm ? '取消' : '申请开票'}
        </Button>
      </div>

      {/* 申请表单 */}
      {showForm && (
        <Card className="border-dashed border-primary/30">
          <CardHeader className="pb-3"><CardTitle className="text-base">申请电子发票</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleApply} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>发票抬头</Label><Input placeholder="公司名称或个人姓名" required /></div>
              <div className="space-y-1.5"><Label>税号</Label><Input placeholder="统一社会信用代码/纳税人识别号" /></div>
              <div className="space-y-1.5"><Label>金额</Label><Input placeholder="自动关联订单金额" disabled defaultValue="--" /></div>
              <div className="space-y-1.5"><Label>接收邮箱</Label><Input type="email" placeholder="invoice@example.com" required /></div>
              <div className="sm:col-span-2 flex gap-2 mt-2">
                <Button type="submit" size="sm">提交申请</Button>
                <Button type="button" variant="outline" size="sm" onClick={() => setShowForm(false)}>取消</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 搜索 */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="搜索发票号或订单号..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* 发票列表 */}
      <div className="space-y-3">
        {mockInvoices.filter(i => i.invoiceNo.includes(search) || i.orderNo.includes(search)).map((inv) => {
          const sc = statusMap[inv.status];
          const ScIcon = sc?.icon || Clock;
          return (
            <Card key={inv.id} className="hover:shadow-sm transition-shadow">
              <CardContent className="py-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <FileText className="w-10 h-10 text-primary shrink-0 mt-0.5 p-2 rounded-lg bg-primary/10" />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-sm font-semibold">{inv.invoiceNo}</span>
                        <Badge className={`${sc?.color || ''} text-xs border-0`}>
                          <ScIcon className="w-3 h-3 mr-0.5" />{sc?.label || inv.status}
                        </Badge>
                      </div>
                      <p className="text-sm mt-0.5 truncate">{inv.title}</p>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        <span>订单: {inv.orderNo}</span>
                        <span>金额: <strong>${inv.amount} {inv.currency}</strong></span>
                        <span>开票: {inv.issuedAt || '--'}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {inv.downloaded && <CheckCircle2 className="w-4 h-4 text-green-500" />}
                    {inv.status === 'completed' && (
                      <Button variant="outline" size="sm"><Download className="w-4 h-4 mr-1" />下载PDF</Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-8 w-8"><Eye className="w-4 h-4" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
