import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Landmark,
  Plus,
  Star,
  Trash2,
  Edit,
  Search,
  CreditCard,
  Building2,
} from 'lucide-react';
import { toast } from 'sonner';

// 模拟银行账户数据
const mockBanks = [
  { id: 1, bankName: '中国银行深圳分行', account: '62284800****8888', currency: 'CNY', isDefault: true, role: 'primary', status: 'normal' },
  { id: 2, bankName: '招商银行深圳分行', account: '62258888****6666', currency: 'CNY', isDefault: false, role: 'payment', status: 'normal' },
  { id: 3, bankName: '汇丰银行香港', account: '000-123456-888', currency: 'USD', isDefault: false, role: 'exchange', status: 'normal' },
  { id: 4, bankName: 'USDT-TRC20钱包', account: 'Txxxxxxxxxxxxxxx', currency: 'USDT', isDefault: false, role: 'crypto', status: 'suspicious' },
];

const roleLabels: Record<string, string> = {
  primary: '主账户', payment: '支付账户', exchange: '兑换账户', ecommerce: '电商账户', gaming: '游戏账户', crypto: '加密货币',
};

export default function Banks() {
  const [showAdd, setShowAdd] = useState(false);
  const [search, setSearch] = useState('');
  const [banks, setBanks] = useState(mockBanks);

  const filtered = banks.filter((b) =>
    b.bankName.toLowerCase().includes(search.toLowerCase()) ||
    b.account.includes(search)
  );

  function handleSetDefault(id: number) {
    setBanks(banks.map((b) => ({ ...b, isDefault: b.id === id })));
    toast.success('已设为默认账户');
  }

  function handleDelete(id: number) {
    setBanks(banks.filter((b) => b.id !== id));
    toast.success('已删除');
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold">银行账户</h2>
          <p className="text-sm text-muted-foreground">管理绑定的企业银行账户和加密货币钱包</p>
        </div>
        <Button onClick={() => setShowAdd(!showAdd)}>
          <Plus className="w-4 h-4 mr-1" /> {showAdd ? '取消' : '添加账户'}
        </Button>
      </div>

      {/* 添加表单 */}
      {showAdd && (
        <Card className="border-dashed border-primary/30">
          <CardHeader className="pb-3"><CardTitle className="text-base">添加新账户</CardTitle></CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5"><Label>银行名称</Label><Input placeholder="如：中国银行" /></div>
              <div className="space-y-1.5"><Label>账号</Label><Input placeholder="输入银行账号" /></div>
              <div className="space-y-1.5"><Label>币种</Label><Input placeholder="CNY / USD / USDT" /></div>
              <div className="space-y-1.5"><Label>用途角色</Label><Input placeholder="主账户/支付/兑换..." /></div>
            </div>
            <div className="flex gap-2 mt-4">
              <Button size="sm" onClick={() => { setShowAdd(false); toast.success('演示模式：已添加'); }}>确认添加</Button>
              <Button variant="outline" size="sm" onClick={() => setShowAdd(false)}>取消</Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* 搜索 */}
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input placeholder="搜索银行或账号..." value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
      </div>

      {/* 账户列表 */}
      <div className="space-y-3">
        {filtered.length === 0 ? (
          <Card>
            <CardContent className="py-12 text-center">
              <CreditCard className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground">暂无银行账户</p>
            </CardContent>
          </Card>
        ) : (
          filtered.map((bank) => (
            <Card key={bank.id} className={bank.status === 'suspicious' ? 'border-orange-200' : ''}>
              <CardContent className="py-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-green-50 flex items-center justify-center shrink-0">
                      <Landmark className="w-5 h-5 text-green-600" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="font-medium text-sm">{bank.bankName}</p>
                        {bank.isDefault && <Badge className="bg-yellow-100 text-yellow-700 text-xs"><Star className="w-3 h-3 mr-0.5" />默认</Badge>}
                        {bank.status === 'suspicious' && <Badge className="bg-orange-100 text-orange-700 text-xs">待审核</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5">{bank.account} · {bank.currency} · {roleLabels[bank.role] || bank.role}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!bank.isDefault && (
                      <Button variant="outline" size="sm" onClick={() => handleSetDefault(bank.id)}>设为默认</Button>
                    )}
                    <Button variant="ghost" size="icon" className="h-8 w-8"><Edit className="w-4 h-4" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDelete(bank.id)}><Trash2 className="w-4 h-4" /></Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
