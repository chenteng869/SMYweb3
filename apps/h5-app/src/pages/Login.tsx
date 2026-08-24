import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ArrowLeft, Phone, ShieldCheck, Loader2, Clock } from 'lucide-react';
import { useNavigate, Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { usePageTitle } from '@/hooks/usePageTitle';
import { cn } from '@/lib/utils';
import { h5 } from '@/lib/api';
import LanguageSwitcher from '@/components/layout/LanguageSwitcher';

type Step = 'phone' | 'code';

export default function Login() {
  const { t } = useTranslation();
  usePageTitle(t('auth.login'));
  const navigate = useNavigate();

  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);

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

  async function handleSendCode() {
    if (!phone || phone.length < 8) {
      setError(t('register.invalidPhone'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      await h5.auth.sendLoginCode(phone);
      setStep('code');
      startCountdown(60);
    } catch (err: any) {
      setError(err.response?.data?.message || t('common.error'));
    } finally {
      setLoading(false);
    }
  }

  async function handleLogin() {
    const codeStr = code.join('');
    if (codeStr.length !== 6) {
      setError(t('register.codeLengthError'));
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res: any = await h5.auth.loginByPhone({ phone, code: codeStr });
      const token = res.token;
      if (token) {
        localStorage.setItem('access_token', token);
        navigate('/', { replace: true });
      } else {
        setError(t('auth.loginFailedNoToken'));
      }
    } catch (err: any) {
      setError(err.response?.data?.message || t('auth.loginFailed'));
    } finally {
      setLoading(false);
    }
  }

  function handleCodeChange(index: number, value: string) {
    if (value && !/^\d$/.test(value)) return;
    const newCode = [...code];
    newCode[index] = value;
    setCode(newCode);
    if (value && index < 5) {
      document.getElementById(`login-code-${index + 1}`)?.focus();
    }
    if (!value && index > 0) {
      document.getElementById(`login-code-${index - 1}`)?.focus();
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-950 flex flex-col">
      {/* Header */}
      <div className="flex items-center gap-3 p-4 pt-6">
        <button
          onClick={() => (step === 'phone' ? navigate(-1) : setStep('phone'))}
          className="p-2 rounded-full bg-white/10"
        >
          <ArrowLeft size={20} className="text-white" />
        </button>
        <h1 className="text-xl font-bold text-white">{t('auth.phoneLoginTitle')}</h1>
        <div className="ml-auto">
          <LanguageSwitcher />
        </div>
      </div>

      {/* Logo area */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col items-center mt-8 mb-10"
      >
        <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-lg shadow-cyan-500/30">
          <ShieldCheck size={36} className="text-white" />
        </div>
        <p className="mt-4 text-white/80 text-sm">{t('auth.loginDesc')}</p>
        <p className="text-white/50 text-xs mt-1">{t('auth.loginSubTitle')}</p>
      </motion.div>

      <AnimatePresence mode="wait">
        {step === 'phone' && (
          <motion.div
            key="phone"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="px-6 space-y-5"
          >
            <div className="space-y-2">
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
              <p className="text-white/30 text-xs">{t('auth.phoneLoginHint')}</p>
            </div>

            {error && (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2.5"
              >
                {error}
              </motion.p>
            )}

            <button
              onClick={handleSendCode}
              disabled={loading || phone.length < 8}
              className={cn(
                'w-full py-3.5 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all',
                loading || phone.length < 8
                  ? 'bg-white/10 cursor-not-allowed'
                  : 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25'
              )}
            >
              {loading ? <Loader2 size={18} className="animate-spin" /> : t('auth.sendCode')}
            </button>
          </motion.div>
        )}

        {step === 'code' && (
          <motion.div
            key="code"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="px-6 space-y-6"
          >
            <p className="text-white/50 text-sm text-center">
              {t('register.codeSentTo')} {phone.slice(0, 3)}****{phone.slice(-4)}
            </p>

            <div className="flex gap-2 justify-center">
              {code.map((digit, i) => (
                <input
                  key={i}
                  id={`login-code-${i}`}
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
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="text-red-400 text-sm text-center bg-red-500/10 rounded-lg px-4 py-2.5"
              >
                {error}
              </motion.p>
            )}

            <div className="flex justify-center gap-4">
              <button
                onClick={handleLogin}
                disabled={loading || code.join('').length !== 6}
                className={cn(
                  'flex-1 py-3.5 rounded-xl font-semibold text-white flex items-center justify-center gap-2 transition-all',
                  loading || code.join('').length !== 6
                    ? 'bg-white/10 cursor-not-allowed'
                    : 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/25'
                )}
              >
                {loading ? <Loader2 size={18} className="animate-spin" /> : t('auth.login')}
              </button>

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
      </AnimatePresence>

      {/* Footer Link */}
      <div className="mt-auto p-6 text-center">
        <p className="text-white/40 text-sm">
          {t('auth.noAccount')}{' '}
          <Link to="/register" className="text-cyan-400 font-medium hover:text-cyan-300">
            {t('auth.goRegister')}
          </Link>
        </p>
        <p className="text-white/25 text-xs mt-3">{t('auth.copyright')}</p>
      </div>
    </div>
  );
}
