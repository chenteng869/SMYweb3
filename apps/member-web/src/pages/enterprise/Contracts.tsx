import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  FileText,
  Plus,
  Search,
  Eye,
  Download,
  PenLine,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
} from 'lucide-react';

const statusConfig: Record<string, { icon: any; color: string; label: string }> = {
  draft: { icon: PenLine, color: 'bg-gray-100 text-gray-700', label: '草稿' },
  pending_sign: { icon: Clock, color: 'bg-yellow-100 text-yellow-700', label: '待签署' },
  signed: { icon: CheckCircle2, color: 'bg-green-100 text-green-700', label: '已签署' },
  expired: { icon: XCircle, color: 'bg-red-100 text-red-700', label: '已过期' },
  dispute: { icon: AlertTriangle, color: 'bg-orange-100 text-orange-700', label: '争议中' },
};

const mockContracts = [
  { id: 1, title: 'WOPC平台服务协议', counterparty: 'WOPC Foundation', type: '服务协议', status: 'signed', signDate: '2024-06-01', expireDate: '2026-06-01', amount: '--' },
  { id: 2, title: 'DLC等级权益协议', counterparty: 'WOPC Foundation', type: '会员协议', status: 'signed', signDate: '2024-06-15', expireDate: '长期有效', amount: '--' },
  { id: 3, title: 'DVSF分红池参与协议', counterparty: 'WOPC Foundation', type: '投资协议', status: 'pending_sign', signDate: '--', expireDate: '--', amount: '$0' },
  { id: 4, title: '团队代理协议 v2', counterparty: 'WOPC Foundation', type: '代理协议', status: 'draft', signDate: '--', expireDate: '--', amount: '--' },
  { id: 5, title: '隐私保护协议', counterparty: 'WOPC Foundation', type: '法律协议', status: 'signed', signDate: '2024-06-01', expireDate: '2027-06-01', amount: '--' },
];

export default function Contracts() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('全部');

  const statuses = ['全部', ...Object.keys(statusConfig)];

  const filtered = mockContracts.filter((c) => {
    const matchSearch = c.title.toLowerCase().includes(search.toLowerCase()) || c.counterparty.toLowerCase().includes(search.toLowerCase());
    const matchStatus = statusFilter === '全部' || c.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">合同管理</h2>
          <p className="text-sm text-muted-foreground">查看和管理电子合同</p>
        </div>
        <Button><Plus className="w-4 h-4 mr-1" /> 新建合同</Button>
      </div>

      {/* 筛选栏 */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {statuses.map((s) => (
            <Button
              key={s}
              variant={statusFilter === s ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(s)}
              className="whitespace-nowrap"
            >
              {s === '全部' ? s : (statusConfig[s]?.label || s)}
            </Button>
          ))}
        </div>
        <div className="relative sm:max-w-xs w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input placeholder="搜索合同名称或对方..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
        </div>
      </div>

      {/* 合同列表 */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-16 text-center">
              <FileText className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground">暂无合同记录</p>
            </CardContent>
          </Card>
        ) : (
          filtered.map((contract) => {
            const sc = statusConfig[contract.status] || statusConfig.draft;
            const StatusIcon = sc.icon;
            return (
              <Card key={contract.id} className="hover:shadow-sm transition-shadow cursor-pointer">
                <CardContent className="py-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <FileText className="w-10 h-10 text-primary shrink-0 mt-0.5 p-2 rounded-lg bg-primary/10" />
                      <div className="min-w-0">
                        <h3 className="font-semibold text-sm truncate">{contract.title}</h3>
                        <p className="text-xs text-muted-foreground mt-0.5">对方: {contract.counterparty} · {contract.type}</p>
                        <div className="flex items-center gap-3 mt-1.5 text-xs text-muted-foreground">
                          <span>签署: {contract.signDate || '--'}</span>
                          <span>到期: {contract.expireDate || '--'}</span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge className={`${sc.color} text-xs border-0`}>
                        <StatusIcon className="w-3 h-3 mr-1" />{sc.label}
                      </Badge>
                      <div className="flex gap-1">
                        <Button variant="ghost" size="icon" className="h-8 w-8"><Eye className="w-4 h-4" /></Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8"><Download className="w-4 h-4" /></Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
