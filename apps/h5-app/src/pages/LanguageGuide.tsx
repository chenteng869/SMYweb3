import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';

/**
 * 首次启动语言引导页
 *
 * 当 localStorage 中没有 'wopc_locale' 时显示此页面。
 * 用户选择语言后存入 localStorage 并跳转登录/首页。
 */
const LANGUAGES = [
  { code: 'zh-CN', name: '简体中文', nativeName: '简体中文', flag: '🇨🇳' },
  { code: 'en-US', name: 'English', nativeName: 'English', flag: '🇺🇸' },
];

export default function LanguageGuide() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const [selected, setSelected] = useState(i18n.language || 'zh-CN');
  const [isLeaving, setIsLeaving] = useState(false);

  const handleSelect = (code: string) => {
    setSelected(code);
    i18n.changeLanguage(code);
  };

  const handleContinue = () => {
    setIsLeaving(true);
    // 延迟一点让动画播放完
    setTimeout(() => {
      navigate('/login', { replace: true });
    }, 300);
  };

  return (
    <AnimatePresence mode="wait">
      {!isLeaving && (
        <motion.div
          key="language-guide"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, y: -20 }}
          transition={{ duration: 0.3 }}
          className="min-h-screen bg-gradient-to-br from-slate-900 via-blue-900 to-indigo-950 flex flex-col items-center justify-center px-6"
        >
          {/* Logo */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: 0.1, type: 'spring', stiffness: 200 }}
            className="mb-10"
          >
            <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-cyan-400 to-blue-600 flex items-center justify-center shadow-2xl shadow-cyan-500/30">
              <span className="text-4xl font-bold text-white">W</span>
            </div>
          </motion.div>

          {/* Title */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="text-center mb-10"
          >
            <h1 className="text-2xl font-bold text-white mb-2">
              {t('guide.title')}
            </h1>
            <p className="text-white/50 text-sm">
              {t('guide.subtitle')}
            </p>
          </motion.div>

          {/* Language Options */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="w-full max-w-sm space-y-3"
          >
            {LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleSelect(lang.code)}
                className={`
                  w-full flex items-center gap-4 p-4 rounded-2xl transition-all duration-200
                  ${selected === lang.code
                    ? 'bg-gradient-to-r from-cyan-500 to-blue-600 shadow-lg shadow-cyan-500/30 scale-[1.02]'
                    : 'bg-white/5 border border-white/10 hover:bg-white/10'
                  }
                `}
              >
                <span className="text-3xl">{lang.flag}</span>
                <div className="flex-1 text-left">
                  <p className={`font-semibold ${selected === lang.code ? 'text-white' : 'text-white/80'}`}>
                    {lang.nativeName}
                  </p>
                  <p className={`text-xs ${selected === lang.code ? 'text-white/70' : 'text-white/40'}`}>
                    {lang.name}
                  </p>
                </div>
                {selected === lang.code && (
                  <motion.span
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    className="w-6 h-6 rounded-full bg-white flex items-center justify-center"
                  >
                    <svg className="w-4 h-4 text-cyan-600" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  </motion.span>
                )}
              </button>
            ))}
          </motion.div>

          {/* Continue Button */}
          <motion.button
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.5 }}
            onClick={handleContinue}
            whileTap={{ scale: 0.97 }}
            className="mt-10 w-full max-w-sm py-4 rounded-2xl font-semibold text-white bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 active:scale-[0.98] shadow-lg shadow-cyan-500/25 transition-all"
          >
            {t('guide.continue')}
          </motion.button>

          {/* Footer */}
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
            className="mt-8 text-white/25 text-xs"
          >
            {t('auth.copyright')}
          </motion.p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
