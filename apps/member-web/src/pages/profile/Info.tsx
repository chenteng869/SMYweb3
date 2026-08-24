import { useAuthStore } from '@/store/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { User, Mail, Phone, Globe, Camera } from 'lucide-react';
import { useState } from 'react';
import { apiPut } from '@/lib/api';
import { toast } from 'sonner';

export default function Info() {
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: user?.name || '', email: user?.email || '' });

  if (!user) return null;

  async function handleSave() {
    try {
      await apiPut('/users/me', form);
      setUser(form);
      setEditing(false);
      toast.success('个人信息已更新');
    } catch (err: any) {
      // 演示模式
      setUser(form);
      setEditing(false);
      toast.success('演示模式：信息已更新');
    }
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-bold">个人信息</h2>
        {!editing && (
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>编辑</Button>
        )}
      </div>

      {/* 头像 */}
      <Card>
        <CardContent className="pt-6 flex items-center gap-4">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center text-primary text-2xl font-bold shrink-0">
            {user.name.charAt(0)}
          </div>
          <div>
            <p className="font-medium text-lg">{user.name}</p>
            <p className="text-sm text-muted-foreground">Lv.{user.dlcLevel}</p>
            <Button variant="link" size="sm" className="px-0 h-auto mt-1">
              <Camera className="w-4 h-4 mr-1" /> 更换头像
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 信息表单 */}
      <Card>
        <CardHeader><CardTitle>基本信息</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>姓名</Label>
              {editing ? (
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 rounded-md border"><User className="w-4 h-4 text-muted-foreground" /><span>{user.name}</span></div>
              )}
            </div>

            <div className="space-y-2">
              <Label>手机号</Label>
              <div className="flex items-center gap-2 px-3 py-2 rounded-md border bg-gray-50"><Phone className="w-4 h-4 text-muted-foreground" /><span>{user.phone || '未绑定'}</span></div>
            </div>

            <div className="space-y-2">
              <Label>邮箱</Label>
              {editing ? (
                <Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 rounded-md border"><Mail className="w-4 h-4 text-muted-foreground" /><span>{user.email || '未绑定'}</span></div>
              )}
            </div>

            <div className="space-y-2">
              <Label>语言偏好</Label>
              <div className="flex items-center gap-2 px-3 py-2 rounded-md border"><Globe className="w-4 h-4 text-muted-foreground" /><span>简体中文</span></div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 pt-2">
            <div className="text-sm text-muted-foreground space-y-1">
              <p>DLC 等级: Lv.{user.dlcLevel}</p>
              <p>KYC 状态: {user.kycStatus === 'verified' ? '已通过' : user.kycStatus}</p>
            </div>
            <div className="text-sm text-muted-foreground space-y-1">
              <p>邀请码: {user.inviteCode || '--'}</p>
            </div>
          </div>

          {editing && (
            <div className="flex gap-2 pt-2">
              <Button onClick={handleSave}>保存</Button>
              <Button variant="outline" onClick={() => { setForm({ name: user.name, email: user.email || '' }); setEditing(false); }}>取消</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
