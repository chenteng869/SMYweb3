import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Phone, ShieldCheck, Eye, EyeOff, Loader2, CheckCircle, Clock } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePageTitle } from '@/hooks/usePageTitle';
import { cn } from '@/lib/utils';
import { h5 } from '@/lib/api';
import LanguageSwitcher from '@/components/layout/LanguageSwitcher';

type Step = 'phone' | 'code' | 'password' | 'done';

export default function Register() {
  const { t } = useTranslation();
  usePageTitle(t('auth.register'));
  const navigate = useNavigate();

  // 表单状态
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // 验证码倒计时
  const [countdown, setCountdown] = useState(0);
  const [codeSent, setCodeSent] = useState(false);

  // 发送验证码
  async function handleSendCode() {
    if (!phone || phone.length < 8) {
      setError(t('register.invalidPhone'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      await h5.auth.sendRegisterCode(phone);
      setCodeSent(true);
      setStep('code');
      startCountdown(60);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }

  // 倒计时
  function startCountdown(seconds: number) {
    setCountdown(seconds);
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }

  // 验证码格式校验（仅本地校验长度，真正的服务端校验放到最后 register() 一次性做——
  // 验证码是一次性消费型，这里如果先调用 /sms/verify-code 把它消费掉，
  // 后面 register() 内部再验证一次就必然失败，会导致所有用户都无法完成注册）
  function handleVerifyCode() {
    const codeStr = code.join('');
    if (codeStr.length !== 6) {
      setError(t('register.codeLengthError'));
      return;
    }
    setError('');
    setStep('password');
  }

  // 完成注册
  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (password !== confirmPassword) {
      setError(t('register.passwordMismatch'));
      return;
    }
    if (password.length < 6) {
      setError(t('register.passwordMinLength'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res: any = await h5.auth.register({
        phone,
        password,
        code: code.join(''),
        name: `${t('register.userPrefix')}${phone.slice(-4)}`,
      });
      if (res.token || res.accessToken) {
        localStorage.setItem('access_token', res.token || res.accessToken);
        setStep('done');
        setTimeout(() => navigate('/', { replace: true }), 2000);
      }
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }

  // 验证码输入框变化
  function handleCodeChange(index: number, value: string) {
    if (value && !/^\d$/.test(value)) return;
    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    // 自动跳到下一个
    if (value && index < 5) {
      const nextInput = document.getElementById(`code-${index + 1}`);
      nextInput?.focus();
    }
    // 自动提交
    if (!value && index > 0) {
      const prevInput = document.getElementById(`code-${index - 1}`);
      prevInput?.focus();
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-950 flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 pt-6">
        <button onClick={() => step === 'phone' ? navigate('/login') : setStep('phone')} className="p-2 rounded-full bg-white/10">
          <ArrowLeft size={20} className="text-white" />
        </button>
        <h1 className="text-xl font-bold text-white">{t('auth.register')}</h1>
        <div className="ml-auto">
          <LanguageSwitcher />
        </div>
      </div>

      {/* Progress Steps */}
      <div className="px-6 pt-4 pb-2">
        <div className="flex items-center gap-2">
          {[
            { key: 'phone', label: t('auth.phone') },
            { key: 'code', label: t('auth.smsCode') },
            { key: 'password', label: t('register.setPassword') },
          ].map((s, i) => (
            <div key={s.key} className="flex items-center gap-2 flex-1">
              <div className={cn(
                'w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold transition-all',
                ['phone', 'code', 'password'].indexOf(step) >= i
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white'
                  : 'bg-white/10 text-white/40'
              )}>
                {['phone', 'code', 'password'].indexOf(step) > i ? (
                  <CheckCircle size={14} />
                ) : (
                  i + 1
                )}
              </div>
              <span className={cn(
                'text-[11px]',
                step === s.key ? 'text-cyan-400 font-medium' : 'text-white/40'
              )}>
                {s.label}
              </span>
              {i < 2 && <div className="flex-1 h-[1px] bg-white/10 mx-1" />}
            </div>
          ))}
        </div>
      </div>

      {/* Step Content */}
      <AnimatePresence mode="wait">
        {/* Step 1: Phone */}
        {step === 'phone' && (
          <motion.div
            key="phone"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="px-6 pt-6 space-y-6"
          >
            <div>
              <h2 className="text-2xl font-bold text-white mb-2">{t('register.inputPhoneTitle')}</h2>
              <p className="text-white/50 text-sm">{t('register.sendCodeHint')}</p>
            </div>

            <div className="space-y-3">
              <label className="text-white/70 text-sm font-medium">{t('auth.phone')}</label>
              <div className="relative">
                <Phone size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-white/40" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 11))}
                  placeholder={t('auth.inputPhone')}
                  maxLength={11}
                  className="w-full pl-12 pr-4 py-3.5 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-400 text-lg tracking-wider"
                  disabled={loading}
                />
              </div>
            </div>

            {error && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2.5">
                {error}
              </motion.p>
            )}

            <motion.button
              whileTap={{ scale: 0.98 }}
              onClick={handleSendCode}
              disabled={loading || phone.length < 8}
              className={cn(
                'w-full py-3.5 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all',
                loading || phone.length < 8
                  ? 'bg-white/10 cursor-not-allowed'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25'
              )}
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <>
                  <ShieldCheck size={18} />
                  {t('auth.sendCode')}
                </>
              )}
            </motion.button>

            <p className="text-center text-white/30 text-xs pt-4">
              {t('auth.agreeTerms')}{t('auth.termsOfService')}{t('auth.and')}{t('auth.privacyPolicy')}
            </p>
          </motion.div>
        )}

        {/* Step 2: Code */}
        {step === 'code' && (
          <motion.div
            key="code"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="px-6 pt-6 space-y-6"
          >
            <div>
              <h2 className="text-2xl font-bold text-white mb-2">{t('register.inputCodeTitle')}</h2>
              <p className="text-white/50 text-sm">{t('register.codeSentTo')} {phone.slice(0, 3)}****{phone.slice(-4)}</p>
            </div>

            {/* 6-digit Code Input */}
            <div className="flex gap-2 justify-center pt-2">
              {code.map((digit, i) => (
                <input
                  key={i}
                  id={`code-${i}`}
                  type="text"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleCodeChange(i, e.target.value)}
                  className={cn(
                    'w-12 h-14 rounded-xl bg-white/10 border text-center text-2xl font-bold text-white',
                    digit ? 'border-cyan-400 bg-cyan-500/10' : 'border-white/10 focus:border-cyan-400'
                  )}
                  disabled={loading}
                />
              ))}
            </div>

            {error && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-sm text-center bg-red-500/10 rounded-lg px-4 py-2.5">
                {error}
              </motion.p>
            )}

            <div className="flex justify-center gap-4 pt-2">
              <motion.button
                whileTap={{ scale: 0.98 }}
                onClick={handleVerifyCode}
                disabled={loading || code.join('').length !== 6}
                className={cn(
                  'flex-1 py-3.5 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all',
                  loading || code.join('').length !== 6
                    ? 'bg-white/10 cursor-not-allowed'
                    : 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25'
                )}
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : t('register.verify')}
              </motion.button>

              <button
                onClick={() => countdown === 0 && handleSendCode()}
                disabled={countdown > 0 || loading}
                className={cn(
                  'px-5 py-3.5 rounded-xl font-medium text-sm transition-all flex items-center gap-1.5',
                  countdown > 0 ? 'text-white/30' : 'text-cyan-400'
                )}
              >
                {countdown > 0 ? (
                  <span className="flex items-center gap-1">
                    <Clock size={14} />
                    {countdown}s
                  </span>
                ) : (
                  <span>{t('register.resendCode')}</span>
                )}
              </button>
            </div>
          </motion.div>
        )}

        {/* Step 3: Password */}
        {step === 'password' && (
          <motion.form
            key="password"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            onSubmit={handleRegister}
            className="px-6 pt-6 space-y-5"
          >
            <div>
              <h2 className="text-2xl font-bold text-white mb-2">{t('register.setPasswordTitle')}</h2>
              <p className="text-white/50 text-sm">{t('register.passwordHint')}</p>
            </div>

            <div className="space-y-3">
              <label className="text-white/70 text-sm font-medium">{t('auth.password')}</label>
              <div className="relative">
                <input
                  type={showPwd ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('register.setPasswordPlaceholder')}
                  minLength={6}
                  className="w-full px-4 py-3.5 pr-12 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-400"
                  disabled={loading}
                />
                <button type="button" onClick={() => setShowPwd(!showPwd)} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/50 hover:text-white/80">
                  {showPwd ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>

            <div className="space-y-3">
              <label className="text-white/70 text-sm font-medium">{t('register.confirmPassword')}</label>
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('register.confirmPasswordPlaceholder')}
                minLength={6}
                className="w-full px-4 py-3.5 rounded-xl bg-white/10 border border-white/10 text-white placeholder:text-white/40 focus:outline-none focus:border-cyan-400"
                disabled={loading}
              />
            </div>

            {error && (
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2.5">
                {error}
              </motion.p>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.98 }}
              disabled={loading || !password || !confirmPassword}
              className={cn(
                'w-full py-3.5 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all mt-4',
                loading || !password || !confirmPassword
                  ? 'bg-white/10 cursor-not-allowed'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25'
              )}
            >
              {loading ? (
                <Loader2 size={18} className="animate-spin" />
              ) : (
                <span>{t('register.completeRegister')}</span>
              )}
            </motion.button>
          </motion.form>
        )}

        {/* Done */}
        {step === 'done' && (
          <motion.div
            key="done"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="px-6 pt-16 flex flex-col items-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 260, damping: 20, delay: 0.1 }}
              className="w-20 h-20 rounded-full bg-gradient-to-br from-teal-400 to-emerald-600 flex items-center justify-center mb-6"
            >
              <CheckCircle size={40} className="text-white" />
            </motion.div>
            <h2 className="text-2xl font-bold text-white mb-2">{t('register.successTitle')}</h2>
            <p className="text-white/50 text-sm">{t('register.redirectHint')}</p>
            <Loader2 size={20} className="animate-spin text-cyan-400 mt-4" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Footer Link */}
      <div className="mt-auto p-6 text-center">
        <p className="text-white/40 text-sm">
          {t('auth.hasAccount')}{' '}
          <Link to="/login" className="text-cyan-400 font-medium hover:text-cyan-300">
            {t('auth.goLogin')}
          </Link>
        </p>
      </div>
    </div>
  );
}
