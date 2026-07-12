import { useAuthStore } from '@/store/auth';
import { DLC_LEVELS } from '@/lib/constants';
import {
  Wallet,
  Users,
  Receipt,
  TrendingUp,
  Fingerprint,
  Star,
  Coins,
  BarChart3,
  ArrowRight,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();

  if (!user) return null;

  const dlcInfo = DLC_LEVELS.find((l) => l.level === user.dlcLevel) || DLC_LEVELS[0];
  const nextLevel = DLC_LEVELS[user.dlcLevel] ? DLC_LEVELS[user.dlcLevel] : null;

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* 欢迎区 */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold">
                你好，{user.name}
                <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-700">
                  Lv.{user.dlcLevel} {dlcInfo.name}
                </span>
              </h1>
              <p className="text-sm text-muted-foreground mt-1">
                欢迎回到 WOPC 会员中心
              </p>
            </div>
            <Button variant="outline" onClick={() => navigate('/profile/info')}>
              编辑资料
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 核心数据卡 */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Wallet} label="USDT 余额" value={`$${user.usdtBalance.toLocaleString()}`} color="text-green-600" />
        <StatCard icon={Coins} label="DVC 积分" value={user.dvcBalance.toLocaleString()} color="text-blue-600" />
        <StatCard icon={Users} label="团队成员" value="--" color="text-purple-600" />
        <StatCard icon={TrendingUp} label="本月业绩" value="$--" color="text-orange-600" />
      </div>

      {/* 二级数据 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* DLC 等级 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Star className="w-4 h-4 text-yellow-500" /> DLC 等级
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center justify-between mb-2">
              <span className="font-semibold">{dlcInfo.name}</span>
              {nextLevel && <span className="text-xs text-muted-foreground">→ {nextLevel.name}</span>}
            </div>
            {nextLevel ? (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-muted-foreground">
                  <span>{user.dvcBalance.toLocaleString()}</span>
                  <span>{nextLevel.minDvc.toLocaleString()}</span>
                </div>
                <div className="w-full bg-gray-200 rounded-full h-1.5">
                  <div
                    className="bg-yellow-500 h-1.5 rounded-full transition-all"
                    style={{ width: `${Math.min(100, (user.dvcBalance / nextLevel.minDvc) * 100)}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-green-600 font-medium">已达到最高等级!</p>
            )}
            <Button variant="link" className="mt-2 px-0 h-auto" onClick={() => navigate('/economy/dlc')}>
              查看详情 <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </CardContent>
        </Card>

        {/* DVSF 分红 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-green-500" /> DVSF 分红
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-green-600">$--</p>
            <p className="text-xs text-muted-foreground mt-1">本期预计分红</p>
            <Button variant="link" className="mt-2 px-0 h-auto" onClick={() => navigate('/economy/dvsf')}>
              查看记录 <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </CardContent>
        </Card>

        {/* DID 状态 */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <Fingerprint className="w-4 h-4 text-blue-500" /> DID 身份
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${user.kycStatus === 'verified' ? 'bg-green-500' : 'bg-yellow-500'}`} />
              <span className="text-sm">{user.kycStatus === 'verified' ? '已激活' : '待完善'}</span>
            </div>
            <p className="text-xs text-muted-foreground mt-1">去中心化数字身份</p>
            <Button variant="link" className="mt-2 px-0 h-auto" onClick={() => navigate('/did')}>
              管理 DID <ArrowRight className="w-3 h-3 ml-1" />
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* 快捷操作 */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">快捷操作</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <QuickAction label="充值USDT" icon={Wallet} onClick={() => navigate('/profile/wallet')} />
            <QuickAction label="邀请好友" icon={Users} onClick={() => navigate('/team/invite')} />
            <QuickAction label="KYC认证" icon={Fingerprint} onClick={() => navigate('/profile/kyc')} />
            <QuickAction label="申请DID" icon={Star} onClick={() => navigate('/did')} />
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: string; color: string }) {
  return (
    <Card>
      <CardContent className="pt-6 pb-4">
        <div className="flex items-center gap-2 text-muted-foreground mb-2">
          <Icon className="w-4 h-4" />
          <span className="text-xs">{label}</span>
        </div>
        <div className={`text-xl font-bold ${color}`}>{value}</div>
      </CardContent>
    </Card>
  );
}

function QuickAction({ label, icon: Icon, onClick }: { label: string; icon: any; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-2 p-3 rounded-lg border border-border hover:bg-accent transition-colors"
    >
      <Icon className="w-5 h-5 text-primary" />
      <span className="text-xs font-medium">{label}</span>
    </button>
  );
}
