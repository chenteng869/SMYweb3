import { useAuthStore } from '@/store/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Wallet as WalletIcon, ArrowDownToLine, ArrowUpFromLine, RefreshCcw, DollarSign } from 'lucide-react';

export default function Wallet() {
  const user = useAuthStore((s) => s.user);
  if (!user) return null;

  // 模拟交易记录
  const mockTxns = [
    { id: 1, time: '2026-06-22 10:30', type: 'earn', amount: '+500', balance: 89320, desc: '邀请奖励' },
    { id: 2, time: '2026-06-21 15:20', type: 'reward', amount: '+200', balance: 88820, desc: '每日签到' },
    { id: 3, time: '2026-06-20 09:00', type: 'spend', amount: '-100', balance: 88720, desc: '订单抵扣' },
    { id: 4, time: '2026-06-19 14:00', type: 'convert', amount: '-500', balance: 88220, desc: '兑换USDT' },
    { id: 5, time: '2026-06-18 11:30', type: 'earn', amount: '+1000', balance: 89220, desc: '团队佣金' },
  ];

  return (
    <div className="space-y-6 max-w-4xl">
      <h2 className="text-xl font-bold">钱包</h2>

      {/* 双钱包卡片 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card className="border-green-200">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <DollarSign className="w-4 h-4" /> USDT 钱包
            </div>
            <p className="text-3xl font-bold text-green-600">${user.usdtBalance.toLocaleString()}</p>
            <div className="flex gap-2 mt-4">
              <Button size="sm" variant="outline"><ArrowDownToLine className="w-4 h-4 mr-1" />充值</Button>
              <Button size="sm" variant="outline"><ArrowUpFromLine className="w-4 h-4 mr-1" />提现</Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-blue-200">
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
              <WalletIcon className="w-4 h-4" /> DVC 积分钱包
            </div>
            <p className="text-3xl font-bold text-blue-600">{user.dvcBalance.toLocaleString()} DVC</p>
            <p className="text-xs text-muted-foreground mt-1">≈ $${(user.dvcBalance * 0.01).toFixed(2)} USD</p>
            <div className="flex gap-2 mt-3">
              <Button size="sm" variant="outline"><RefreshCcw className="w-4 h-4 mr-1" />兑换</Button>
              <Button size="sm" variant="outline">明细</Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* DVC 收支明细 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">DVC 收支明细</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 pr-4 font-medium text-muted-foreground">时间</th>
                  <th className="text-left py-2 pr-4 font-medium text-muted-foreground">类型</th>
                  <th className="text-right py-2 pr-4 font-medium text-muted-foreground">金额</th>
                  <th className="text-right py-2 pr-4 font-medium text-muted-foreground">余额</th>
                  <th className="text-left py-2 font-medium text-muted-foreground">说明</th>
                </tr>
              </thead>
              <tbody>
                {mockTxns.map((tx) => (
                  <tr key={tx.id} className="border-b border-border last:border-0 hover:bg-accent/50">
                    <td className="py-2.5 pr-4 text-muted-foreground whitespace-nowrap">{tx.time}</td>
                    <td className="py-2.5 pr-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
                        tx.type === 'earn' ? 'bg-green-100 text-green-700' :
                        tx.type === 'spend' ? 'bg-red-100 text-red-700' :
                        tx.type === 'convert' ? 'bg-blue-100 text-blue-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {tx.type === 'earn' ? '获得' : tx.type === 'spend' ? '消费' : tx.type === 'convert' ? '兑换' : '奖励'}
                      </span>
                    </td>
                    <td className={`py-2.5 pr-4 text-right font-medium whitespace-nowrap ${tx.amount.startsWith('+') ? 'text-green-600' : 'text-red-600'}`}>
                      {tx.amount}
                    </td>
                    <td className="py-2.5 pr-4 text-right text-muted-foreground whitespace-nowrap">{tx.balance.toLocaleString()}</td>
                    <td className="py-2.5 text-muted-foreground">{tx.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
