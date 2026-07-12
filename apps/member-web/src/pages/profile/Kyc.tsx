import { useAuthStore } from '@/store/auth';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ShieldCheck, ShieldAlert, Clock, CheckCircle, XCircle, Upload, FileText } from 'lucide-react';
import { KYC_STATUS } from '@/lib/constants';

export default function Kyc() {
  const user = useAuthStore((s) => s.user);

  if (!user) return null;

  const statusKey = user.kycStatus as keyof typeof KYC_STATUS;
  const statusInfo = KYC_STATUS[statusKey] || KYC_STATUS.unverified;
  const isVerified = user.kycStatus === 'verified';
  const isPending = user.kycStatus === 'pending';

  return (
    <div className="space-y-6 max-w-3xl">
      <h2 className="text-xl font-bold">KYC 身份认证</h2>

      {/* 状态卡片 */}
      <Card className={isVerified ? 'border-green-200 bg-green-50/50' : ''}>
        <CardContent className="pt-8 pb-8 text-center">
          {isVerified ? (
            <>
              <ShieldCheck className="w-16 h-16 mx-auto text-green-500 mb-4" />
              <h3 className="text-lg font-semibold text-green-700">KYC 认证已通过</h3>
              <p className="text-sm text-muted-foreground mt-1">您的身份已验证，可享受全部平台功能</p>
            </>
          ) : isPending ? (
            <>
              <Clock className="w-16 h-16 mx-auto text-yellow-500 mb-4" />
              <h3 className="text-lg font-semibold text-yellow-700">审核中</h3>
              <p className="text-sm text-muted-foreground mt-1">我们正在审核您的资料，通常 1-3 个工作日</p>
            </>
          ) : (
            <>
              <ShieldAlert className="w-16 h-16 mx-auto text-red-400 mb-4" />
              <h3 className="text-lg font-semibold text-red-600">{statusInfo.label}</h3>
              <p className="text-sm text-muted-foreground mt-1">请提交身份认证资料以解锁更多功能</p>
            </>
          )}

          <Badge className={`mt-4 ${statusInfo.color}`}>{statusInfo.label}</Badge>
        </CardContent>
      </Card>

      {/* 提交表单（仅未认证状态显示） */}
      {!isVerified && !isPending && (
        <Card>
          <CardHeader><CardTitle>提交 KYC 认证</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              请准备以下材料并上传：
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <UploadField label="真实姓名" placeholder="与证件一致" />
              <UploadField label="身份证号码" placeholder="18位身份证号" />
              <UploadField label="身份证正面照" type="file" />
              <UploadField label="身份证反面照" type="file" />
              <UploadField label="手持身份证照" type="file" className="sm:col-span-2" />
            </div>

            <Button className="w-full" size="lg">
              <FileText className="mr-2 w-4 h-4" /> 提交认证
            </Button>
          </CardContent>
        </Card>
      )}

      {/* 已提交信息预览（审核中显示） */}
      {isPending && (
        <Card>
          <CardHeader><CardTitle>已提交的资料</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-2 text-sm">
              <InfoRow label="姓名" value="--" />
              <InfoRow label="证件类型" value="身份证" />
              <InfoRow label="提交时间" value={new Date().toLocaleDateString('zh-CN')} />
              <InfoRow label="预计完成" value="1-3个工作日" />
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function UploadField({ label, placeholder, type = "text", className = "" }: any) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      <label className="text-sm font-medium">{label}</label>
      {type === 'file' ? (
        <label className="flex items-center justify-center h-24 border-2 border-dashed border-border rounded-md cursor-pointer hover:border-primary transition-colors">
          <div className="text-center text-muted-foreground">
            <Upload className="w-5 h-5 mx-auto mb-1" />
            <span className="text-xs">点击上传图片</span>
          </div>
        </label>
      ) : (
        <input className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-ring" placeholder={placeholder} />
      )}
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-1.5 border-b border-border last:border-0">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{value}</span>
    </div>
  );
}
