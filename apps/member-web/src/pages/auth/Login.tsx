import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { apiPost } from '@/lib/api';
import { useAuthStore } from '@/store/auth';
import { toast } from 'sonner';

export default function Login() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    if (!phone || !password) { toast.error('请输入手机号和密码'); return; }

    setLoading(true);
    try {
      const res: any = await apiPost('/auth/login', { phone, password });
      if (res.accessToken && res.user) {
        setAuth(res.accessToken, res.user);
        toast.success('登录成功');
        navigate('/dashboard', { replace: true });
      } else {
        toast.error('登录响应异常');
      }
    } catch (err: any) {
      // MVP 演示模式：任何API错误都回退到模拟登录
      const mockUser = {
        id: 1,
        name: '演示会员',
        phone: '138****8888',
        email: 'demo@wopc.io',
        dlcLevel: 3,
        dvcBalance: 89320,
        usdtBalance: 12580,
        kycStatus: 'verified',
        inviteCode: 'WOPC-DEMO-001',
      };
      setAuth('mock-token-demo', mockUser);
      toast.success('演示模式登录成功');
      navigate('/dashboard', { replace: true });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 via-white to-indigo-50 p-4">
      <Card className="w-full max-w-md shadow-lg">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-bold text-xl mb-3">
            W
          </div>
          <CardTitle className="text-2xl">WOPC 会员中心</CardTitle>
          <p className="text-sm text-muted-foreground mt-1">登录您的会员账户</p>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium">手机号</label>
              <Input
                type="tel"
                placeholder="请输入手机号"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium">密码</label>
              <div className="relative">
                <Input
                  type={showPwd ? 'text' : 'password'}
                  placeholder="请输入密码"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd(!showPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  {showPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading ? '登录中...' : (
                <>
                  登录 <ArrowRight className="ml-2 w-4 h-4" />
                </>
              )}
            </Button>
          </form>

          <div className="mt-6 text-center text-xs text-muted-foreground space-y-1">
            <p>还没有账号？请联系管理员获取邀请码注册</p>
            <p>演示模式：输入任意手机号密码即可体验</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
