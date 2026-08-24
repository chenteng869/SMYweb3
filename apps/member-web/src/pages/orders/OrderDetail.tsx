import { useParams, useNavigate } from 'react-router-dom';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  ArrowLeft,
  Receipt,
  Clock,
  CheckCircle2,
  Loader2,
  CreditCard,
  MessageSquareWarning,
  ExternalLink,
} from 'lucide-react';

const mockOrder = {
  id: 1,
  orderNo: 'WO20260622001',
  product: 'DLC Gold 升级包',
  description: '从 Silver 等级升级到 Gold 等级，解锁团队报表、优先客服等权益',
  amount: 500,
  currency: 'USDT',
  status: 'completed',
  paymentMethod: 'USDT-TRC20',
  txHash: '0x8f3a2c1b4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a',
  createdAt: '2026-06-22 14:30',
  paidAt: '2026-06-22 14:32',
};

const timeline = [
  { step: '订单创建', time: '2026-06-22 14:30', done: true },
  { step: '等待付款', time: '2026-06-22 14:30', done: true },
  { step: '付款确认', time: '2026-06-22 14:32', done: true },
  { step: '处理中', time: '2026-06-22 14:35', done: true },
  { step: '已完成', time: '2026-06-22 14:40', done: true },
];

export default function OrderDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <div className="space-y-6 max-w-4xl">
      <Button variant="ghost" className="mb-2" onClick={() => navigate(-1)}>
        <ArrowLeft className="w-4 h-4 mr-1" /> 返回订单列表
      </Button>

      <h2 className="text-xl font-bold">订单详情</h2>

      {/* 订单状态 + 基本信息 */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 mb-6">
            <div>
              <p className="text-sm text-muted-foreground">订单号</p>
              <p className="font-mono font-semibold">{mockOrder.orderNo}</p>
            </div>
            <Badge className={`text-sm px-3 py-1 ${mockOrder.status === 'completed' ? 'bg-green-100 text-green-700' : 'bg-blue-100 text-blue-700'}`}>
              {mockOrder.status === 'completed' ? <><CheckCircle2 className="w-4 h-4 mr-1 inline" /> 已完成</> : <><Loader2 className="w-4 h-4 mr-1 inline" /> 处理中</>}
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
            <DetailField label="商品/服务" value={mockOrder.product} />
            <DetailField label="金额" value={`${mockOrder.amount} ${mockOrder.currency}`} highlight />
            <DetailField label="支付方式" value={mockOrder.paymentMethod} />
            <DetailField label="创建时间" value={mockOrder.createdAt} />
            <DetailField label="支付时间" value={mockOrder.paidAt} />
            <DetailField label="交易哈希" value={mockOrder.txHash} mono />
          </div>

          <p className="text-sm text-muted-foreground bg-accent/50 rounded-md p-3">{mockOrder.description}</p>
        </CardContent>
      </Card>

      {/* 状态时间线 */}
      <Card>
        <CardHeader><CardTitle>订单状态时间线</CardTitle></CardHeader>
        <CardContent>
          <div className="relative pl-6 space-y-4 before:absolute before:left-[11px] before:top-0 before:bottom-0 before:w-px before:bg-border">
            {timeline.map((t, i) => (
              <div key={i} className="relative flex gap-4 before:absolute before:-left-6 before:top-1.5 before:w-3 before:h-3 before:rounded-full before:bg-background before:border-2 before:border-primary">
                <div className="flex-1 min-w-0">
                  <p className={`text-sm font-medium ${t.done ? '' : 'text-muted-foreground'}`}>{t.step}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{t.time}</p>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 支付记录 */}
      <Card>
        <CardHeader><CardTitle>支付记录</CardTitle></CardHeader>
        <CardContent>
          <div className="flex items-center justify-between p-3 rounded-lg bg-green-50 border border-green-200">
            <div className="flex items-center gap-3">
              <CreditCard className="w-8 h-8 text-green-600" />
              <div>
                <p className="text-sm font-medium">USDT-TRC20 支付成功</p>
                <p className="text-xs text-muted-foreground">TX: {mockOrder.txHash.slice(0, 16)}...</p>
              </div>
            </div>
            <span className="font-semibold text-green-600">-${mockOrder.amount} USDT</span>
          </div>
          <Button variant="outline" size="sm" className="mt-3" onClick={() => navigate('/orders/payments')}>
            查看全部支付记录
          </Button>
        </CardContent>
      </Card>

      {/* 操作 */}
      <div className="flex gap-3">
        <Button variant="outline"><ExternalLink className="w-4 h-4 mr-1" /> 查看链上交易</Button>
        <Button variant="outline"><MessageSquareWarning className="w-4 h-4 mr-1" /> 申请售后</Button>
        <Button variant="outline" onClick={() => navigate('/orders/invoices')}>申请发票</Button>
      </div>
    </div>
  );
}

function DetailField({ label, value, highlight, mono }: { label: string; value: string; highlight?: boolean; mono?: boolean }) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={`text-sm font-medium ${highlight ? 'text-green-600' : ''} ${mono ? 'font-mono text-xs break-all' : ''}`}>{value}</p>
    </div>
  );
}
