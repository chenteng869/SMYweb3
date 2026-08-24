import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  Building2,
  Plus,
  Search,
  Eye,
  Calendar,
  MapPin,
  MoreVertical,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
} from 'lucide-react';

// 模拟数据
const mockCompanies = [
  {
    id: 1,
    name: '太初合一科技有限公司',
    type: '有限责任公司',
    regNumber: '91440300MA5HXXXXXX',
    status: 'active',
    statusLabel: '正常运营',
    capital: '1000万 CNY',
    registeredAt: '2024-03-15',
    address: '深圳市南山区科技园',
    director: '陈腾太初',
  },
  {
    id: 2,
    name: 'WOPC Digital Services Ltd',
    type: '股份有限公司',
    regNumber: '20240001HK',
    status: 'pending',
    statusLabel: '审核中',
    capital: '$500万 USD',
    registeredAt: '2026-05-20',
    address: '香港中环金融街8号',
    director: '陈腾太初',
  },
  {
    id: 3,
    name: '萨摩亚国际控股公司',
    type: '离岸公司',
    regNumber: 'SAM-2024-08866',
    status: 'restricted',
    statusLabel: '受限',
    capital: '$10万 USD',
    registeredAt: '2024-06-01',
    address: 'Apia, Samoa',
    director: '陈腾太初',
  },
];

const statusMap: Record<string, { icon: any; color: string }> = {
  active: { icon: CheckCircle2, color: 'bg-green-100 text-green-700' },
  pending: { icon: Clock, color: 'bg-yellow-100 text-yellow-700' },
  restricted: { icon: AlertTriangle, color: 'bg-orange-100 text-orange-700' },
  frozen: { icon: XCircle, color: 'bg-red-100 text-red-700' },
};

export default function Companies() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');

  const filtered = mockCompanies.filter((c) =>
    c.name.toLowerCase().includes(search.toLowerCase()) ||
    c.regNumber.includes(search)
  );

  return (
    <div className="space-y-6 max-w-6xl">
      {/* 头部 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">我的企业</h2>
          <p className="text-sm text-muted-foreground">管理您的公司和关联企业信息</p>
        </div>
        <Button onClick={() => navigate('/enterprise/companies/new')}>
          <Plus className="w-4 h-4 mr-1" /> 新建公司
        </Button>
      </div>

      {/* 快捷入口 */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { icon: Building2, label: '公司管理', to: '/enterprise/companies', active: true },
          { icon: LandmarkIcon, label: '银行账户', to: '/enterprise/banks' },
          { icon: FolderOpenIcon, label: '文档中心', to: '/enterprise/documents' },
          { icon: FileTextIcon, label: '合同管理', to: '/enterprise/contracts' },
        ].map((item) => (
          <Card key={item.label} className={`cursor-pointer transition-colors ${item.active ? 'border-primary bg-primary/5' : 'hover:border-primary/50'}`} onClick={() => navigate(item.to)}>
            <CardContent className="pt-4 pb-4 text-center">
              <item.icon className="w-7 h-7 mx-auto mb-1.5 text-primary" />
              <span className="text-sm font-medium">{item.label}</span>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* 搜索栏 */}
      <div className="flex gap-2">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="搜索公司名称或注册号..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
      </div>

      {/* 公司卡片列表 */}
      {filtered.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Building2 className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
            <p className="text-muted-foreground">没有找到匹配的公司</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => setSearch('')}>清除搜索</Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((company) => {
            const st = statusMap[company.status] || statusMap.pending;
            const StatusIcon = st.icon;
            return (
              <Card key={company.id} className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => navigate(`/enterprise/companies/${company.id}`)}>
                <CardContent className="pt-5">
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <div className="w-10 h-10 rounded-lg bg-blue-50 flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-blue-600" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm line-clamp-1">{company.name}</h3>
                        <p className="text-xs text-muted-foreground">{company.type}</p>
                      </div>
                    </div>
                    <Badge variant="secondary" className={`${st.color} text-xs border-0`}>
                      <StatusIcon className="w-3 h-3 mr-1" />
                      {company.statusLabel}
                    </Badge>
                  </div>

                  <div className="space-y-1.5 text-xs text-muted-foreground">
                    <InfoRow icon={FileCode} value={company.regNumber} />
                    <InfoRow icon={DollarSignIcon} value={company.capital} />
                    <InfoRow icon={Calendar} value={company.registeredAt} />
                    <InfoRow icon={MapPin} value={company.address} truncate />
                  </div>

                  <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
                    <span className="text-xs text-muted-foreground">法人: {company.director}</span>
                    <Button variant="ghost" size="sm" className="h-7 text-xs">
                      <Eye className="w-3.5 h-3.5 mr-1" /> 详情
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function InfoRow({ icon: Icon, value, truncate }: { icon: any; value: string; truncate?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className={truncate ? 'truncate' : ''}>{value}</span>
    </div>
  );
}

// 内联图标组件（避免额外导入）
function LandmarkIcon(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M3 21h18M3 7v1a3 3 0 0 0 6 0V7m0 1a3 3 0 0 0 6 0V7m0 1a3 3 0 0 0 6 0V7H3l2-4h14l2 4"/><path d="M6 21v-4a3 3 0 0 1 3-3h6a3 3 0 0 1 3 3v4"/></svg>;
}
function FolderOpenIcon(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="m6 14 1.45-4.36a2 2 0 0 1 1.9-1.39h5.3a2 2 0 0 1 1.9 1.39L18 14"/><path d="M4 18h16"/><path d="M8 22V10a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v12"/><path d="M12 6V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v2"/></svg>;
}
function FileTextIcon(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/></svg>;
}
function FileCode(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="m10 13-2 2 2 2"/><path d="m14 17 2-2-2-2"/></svg>;
}
function DollarSignIcon(props: any) {
  return <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="12" x2="12" y1="2" y2="22"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>;
}
