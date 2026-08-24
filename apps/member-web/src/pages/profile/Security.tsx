import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Lock, Eye, EyeOff, Monitor, Smartphone, Trash2, LogOut } from 'lucide-react';
import { toast } from 'sonner';

const mockSessions = [
  { id: 1, device: 'Chrome / Windows', ip: '192.168.8.3', lastActive: '刚刚', current: true },
  { id: 2, device: 'Safari / iPhone 14', ip: '192.168.8.25', lastActive: '2小时前', current: false },
];

export default function Security() {
  const [showOldPwd, setShowOldPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    toast.success('演示模式：密码修改成功');
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold">安全设置</h2>

      {/* 修改密码 */}
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Lock className="w-5 h-5" /> 修改密码</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
            <div className="space-y-2">
              <Label>当前密码</Label>
              <div className="relative">
                <Input type={showOldPwd ? 'text' : 'password'} placeholder="输入当前密码" className="pr-10" />
                <button type="button" onClick={() => setShowOldPwd(!showOldPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showOldPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>新密码</Label>
              <div className="relative">
                <Input type={showNewPwd ? 'text' : 'password'} placeholder="输入新密码（至少8位）" className="pr-10" />
                <button type="button" onClick={() => setShowNewPwd(!showNewPwd)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                  {showNewPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label>确认新密码</Label>
              <Input type="password" placeholder="再次输入新密码" />
            </div>
            <Button type="submit">确认修改</Button>
          </form>
        </CardContent>
      </Card>

      {/* 登录设备管理 */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span className="flex items-center gap-2"><Monitor className="w-5 h-5" /> 登录设备</span>
            <Button variant="destructive" size="sm" variant="outline" onClick={() => toast.success('已强制下线其他设备')}>
              <LogOut className="w-4 h-4 mr-1" /> 下线所有其他设备
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {mockSessions.map((session) => (
              <div key={session.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div className="flex items-center gap-3">
                  <Smartphone className="w-5 h-5 text-muted-foreground" />
                  <div>
                    <p className="text-sm font-medium">{session.device}</p>
                    <p className="text-xs text-muted-foreground">{session.ip} · {session.lastActive}</p>
                  </div>
                </div>
                {session.current ? (
                  <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded">当前设备</span>
                ) : (
                  <Button variant="ghost" size="sm" className="text-destructive hover:text-destructive">
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 绑定手机/邮箱 */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">手机号</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm mb-3">138****8888</p>
            <Button variant="outline" size="sm" w-full>更换手机号</Button>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-3"><CardTitle className="text-sm">邮箱</CardTitle></CardHeader>
          <CardContent>
            <p className="text-sm mb-3">demo@wopc.io</p>
            <Button variant="outline" size="sm" w-full>更换邮箱</Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
