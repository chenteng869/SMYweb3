import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  User,
  Mail,
  Phone,
  Camera,
  Lock,
  Bell,
  MessageSquare,
  Smartphone,
  Save,
  CheckCircle2,
  AlertTriangle,
  Eye,
  EyeOff,
  ShieldAlert,
  LogOut,
  ChevronRight,
} from 'lucide-react';

/* ─── API stub ─── */
const api = {
  auth: {
    profile: () =>
      Promise.resolve({
        name: '陈董',
        email: 'chendong@taichu.com',
        phone: '+86 138****8888',
        avatar: null,
      }),
    updateProfile: (data: Record<string, unknown>) =>
      Promise.resolve({ success: true, ...data }),
    changePassword: (data: { oldPassword: string; newPassword: string }) =>
      Promise.resolve({ success: true }),
    updateNotifications: (prefs: Record<string, boolean>) =>
      Promise.resolve({ success: true }),
    deleteAccount: () => Promise.resolve({ success: true }),
  },
};

export default function AccountSettings() {
  const [profile, setProfile] = useState<{
    name: string;
    email: string;
    phone: string;
    avatar: string | null;
  } | null>(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');

  // Password fields
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showOldPwd, setShowOldPwd] = useState(false);
  const [showNewPwd, setShowNewPwd] = useState(false);

  // Notification toggles
  const [emailNotif, setEmailNotif] = useState(true);
  const [pushNotif, setPushNotif] = useState(true);
  const [smsNotif, setSmsNotif] = useState(false);

  // UI state
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmed, setDeleteConfirmed] = useState(false);

  useEffect(() => {
    api.auth.profile().then((data) => {
      if (data) {
        setProfile(data);
        setEditName(data.name);
        setEditEmail(data.email);
        setEditPhone(data.phone);
      }
    });
  }, []);

  const handleSaveProfile = async () => {
    setSaving(true);
    setSaveSuccess(null);
    setSaveError(null);
    try {
      await api.auth.updateProfile({
        name: editName,
        email: editEmail,
        phone: editPhone,
      });
      setSaveSuccess('个人资料已更新');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch {
      setSaveError('保存失败，请重试');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async () => {
    if (newPassword !== confirmPassword) {
      setSaveError('两次输入的新密码不一致');
      return;
    }
    if (newPassword.length < 6) {
      setSaveError('新密码长度不能少于6位');
      return;
    }
    setSaving(true);
    setSaveSuccess(null);
    setSaveError(null);
    try {
      await api.auth.changePassword({ oldPassword, newPassword });
      setSaveSuccess('密码修改成功');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch {
      setSaveError('密码修改失败，请检查原密码是否正确');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifications = async () => {
    try {
      await api.auth.updateNotifications({
        email: emailNotif,
        push: pushNotif,
        sms: smsNotif,
      });
      setSaveSuccess('通知偏好已保存');
      setTimeout(() => setSaveSuccess(null), 3000);
    } catch {
      setSaveError('保存失败');
    }
  };

  const handleDeleteAccount = async () => {
    if (!deleteConfirmed) return;
    setSaving(true);
    try {
      await api.auth.deleteAccount();
      setSaveSuccess('账户注销申请已提交');
      setShowDeleteConfirm(false);
      setDeleteConfirmed(false);
    } catch {
      setSaveError('注销失败，请联系客服');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <div className="bg-gradient-to-r from-slate-50 to-gray-50 border-b border-gray-200">
        <div className="max-w-4xl mx-auto px-6 py-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3B82F6]/10 flex items-center justify-center">
              <User size={22} className="text-[#3B82F6]" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-gray-900">账户设置</h1>
              <p className="text-sm text-gray-500">管理您的个人信息与安全设置</p>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 py-8 space-y-8">
        {/* ═══ SUCCESS / ERROR TOAST ═══ */}
        <AnimatePresence>
          {saveSuccess && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm"
            >
              <CheckCircle2 size={16} />
              {saveSuccess}
            </motion.div>
          )}
          {saveError && (
            <motion.div
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              className="flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              <AlertTriangle size={16} />
              {saveError}
            </motion.div>
          )}
        </AnimatePresence>

        {/* ═══ PROFILE SECTION ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="rounded-2xl border border-gray-200 bg-white overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <User size={18} className="text-[#3B82F6]" />
              个人资料
            </h2>
          </div>
          <div className="p-6 space-y-5">
            {/* Avatar Row */}
            <div className="flex items-center gap-5">
              <div className="relative group">
                <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-indigo-500 flex items-center justify-center text-white text-2xl font-bold">
                  {profile?.name?.[0] || 'U'}
                </div>
                <button className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-lg bg-[#3B82F6] text-white flex items-center justify-center shadow-md hover:bg-[#2563EB] transition-colors">
                  <Camera size={13} />
                </button>
              </div>
              <div>
                <p className="text-sm font-medium text-gray-900">{profile?.name || '用户'}</p>
                <p className="text-xs text-gray-400 mt-0.5">点击头像更换照片</p>
              </div>
            </div>

            {/* Name */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">姓名</label>
              <input
                type="text"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full h-11 px-4 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                placeholder="请输入姓名"
              />
            </div>

            {/* Email + Phone row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Mail size={13} className="inline mr-1 text-gray-400" />
                  邮箱
                </label>
                <input
                  type="email"
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                  placeholder="email@example.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  <Phone size={13} className="inline mr-1 text-gray-400" />
                  手机号
                </label>
                <input
                  type="tel"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                  placeholder="+86"
                />
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={handleSaveProfile}
              disabled={saving}
              className="flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-2.5 rounded-xl bg-[#3B82F6] text-white text-sm font-medium hover:bg-[#2563EB] disabled:opacity-50 transition-colors"
            >
              {saving ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                  className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                />
              ) : (
                <Save size={16} />
              )}
              保存资料
            </motion.button>
          </div>
        </motion.section>

        {/* ═══ CHANGE PASSWORD ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.35 }}
          className="rounded-2xl border border-gray-200 bg-white overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Lock size={18} className="text-[#3B82F6]" />
              修改密码
            </h2>
          </div>
          <div className="p-6 space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">当前密码</label>
              <div className="relative">
                <input
                  type={showOldPwd ? 'text' : 'password'}
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  className="w-full h-11 pl-4 pr-11 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                  placeholder="输入当前密码"
                />
                <button
                  onClick={() => setShowOldPwd(!showOldPwd)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  {showOldPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">新密码</label>
                <div className="relative">
                  <input
                    type={showNewPwd ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full h-11 pl-4 pr-11 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                    placeholder="至少6位"
                  />
                  <button
                    onClick={() => setShowNewPwd(!showNewPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    {showNewPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">确认新密码</label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl border border-gray-200 text-sm text-gray-900 focus:outline-none focus:border-[#3B82F6] focus:ring-1 focus:ring-[#3B82F6]/20 transition-colors"
                  placeholder="再次输入新密码"
                />
              </div>
            </div>
            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={handleChangePassword}
              disabled={saving || !oldPassword || !newPassword}
              className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              <Lock size={15} />
              更新密码
            </motion.button>
          </div>
        </motion.section>

        {/* ═══ NOTIFICATION PREFERENCES ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15, duration: 0.35 }}
          className="rounded-2xl border border-gray-200 bg-white overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-bold text-gray-900 flex items-center gap-2">
              <Bell size={18} className="text-[#3B82F6]" />
              通知偏好
            </h2>
          </div>
          <div className="p-6 space-y-4">
            {[
              {
                key: 'email',
                label: '邮件通知',
                desc: '订单状态变更、重要公告等通过邮件通知您',
                icon: Mail,
                value: emailNotif,
                setter: setEmailNotif,
              },
              {
                key: 'push',
                label: '推送通知',
                desc: '实时接收平台消息推送（需在浏览器中授权）',
                icon: Smartphone,
                value: pushNotif,
                setter: setPushNotif,
              },
              {
                key: 'sms',
                label: '短信通知',
                desc: '安全验证码和紧急通知将通过短信发送',
                icon: MessageSquare,
                value: smsNotif,
                setter: setSmsNotif,
              },
            ].map((item) => (
              <div
                key={item.key}
                className="flex items-center justify-between p-4 rounded-xl bg-gray-50/50 border border-gray-100"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-blue-50 flex items-center justify-center">
                    <item.icon size={16} className="text-[#3B82F6]" />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-900">
                      {item.label}
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      {item.desc}
                    </p>
                  </div>
                </div>
                <motion.button
                  whileTap={{ scale: 0.95 }}
                  onClick={() => item.setter(!item.value)}
                  className={`w-12 h-7 rounded-full relative transition-colors duration-200 ${
                    item.value ? 'bg-[#3B82F6]' : 'bg-gray-300'
                  }`}
                >
                  <motion.div
                    className="w-5 h-5 rounded-full bg-white absolute top-1 shadow-sm"
                    animate={{ left: item.value ? '22px' : '2px' }}
                    transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                  />
                </motion.button>
              </div>
            ))}

            <motion.button
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.99 }}
              onClick={handleSaveNotifications}
              className="flex items-center justify-center gap-2 w-full sm:w-auto px-6 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Bell size={15} />
              保存偏好设置
            </motion.button>
          </div>
        </motion.section>

        {/* ═══ DANGER ZONE ═══ */}
        <motion.section
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2, duration: 0.35 }}
          className="rounded-2xl border border-red-200 bg-red-50/30 overflow-hidden"
        >
          <div className="px-6 py-4 border-b border-red-100">
            <h2 className="text-base font-bold text-red-700 flex items-center gap-2">
              <ShieldAlert size={18} />
              危险操作区
            </h2>
          </div>
          <div className="p-6">
            {!showDeleteConfirm ? (
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-gray-900">
                    注销账户
                  </p>
                  <p className="text-xs text-gray-500 mt-1 max-w-md">
                    注销后您的所有数据将被永久删除且无法恢复。此操作不可逆，请谨慎操作。
                  </p>
                </div>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => setShowDeleteConfirm(true)}
                  className="shrink-0 px-4 py-2 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 transition-colors shadow-sm"
                >
                  注销账户
                </motion.button>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                className="space-y-4"
              >
                <div className="rounded-xl bg-red-100/60 border border-red-200 p-4">
                  <div className="flex items-start gap-2">
                    <AlertTriangle size={18} className="text-red-600 shrink-0 mt-0.5" />
                    <div className="text-sm text-red-800">
                      <p className="font-semibold">确认注销账户？</p>
                      <ul className="mt-2 space-y-1 text-red-600 list-disc list-inside">
                        <li>所有个人数据将被永久删除</li>
                        <li>未使用的积分和 Token 将不予退还</li>
                        <li>进行中的订单可能受到影响</li>
                      </ul>
                    </div>
                  </div>
                </div>
                <label className="flex items-center gap-2 text-sm text-gray-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={deleteConfirmed}
                    onChange={(e) => setDeleteConfirmed(e.target.checked)}
                    className="w-4 h-4 rounded border-gray-300 text-red-600 focus:ring-red-500"
                  />
                  我已了解以上风险，确认要注销账户
                </label>
                <div className="flex gap-3">
                  <button
                    onClick={() => {
                      setShowDeleteConfirm(false);
                      setDeleteConfirmed(false);
                    }}
                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
                  >
                    取消
                  </button>
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={handleDeleteAccount}
                    disabled={!deleteConfirmed || saving}
                    className="flex-1 py-2.5 rounded-xl bg-red-600 text-white text-sm font-medium hover:bg-red-700 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  >
                    {saving && (
                      <motion.div
                        animate={{ rotate: 360 }}
                        transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                        className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                      />
                    )}
                    确认注销
                  </motion.button>
                </div>
              </motion.div>
            )}
          </div>
        </motion.section>
      </div>
    </div>
  );
}
