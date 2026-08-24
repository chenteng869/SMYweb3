import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Globe, Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * 语言切换组件（下拉面板）
 *
 * 在 TopBar 右侧使用，点击地球图标弹出语言选择列表。
 * 切换后立即生效：i18n.locale + localStorage + API Accept-Language 头。
 */

const LANGUAGES = [
  { code: 'zh-CN', name: '简体中文', flag: '🇨🇳', active: true },
  { code: 'en-US', name: 'English', flag: '🇺🇸', active: true },
  { code: 'sm', name: 'Samoan', flag: '🇼🇸', active: false },
  { code: 'ja', name: '日本語', flag: '🇯🇵', active: false },
  { code: 'ko', name: '한국어', flag: '🇰🇷', active: false },
  { code: 'zh-TW', name: '繁體中文', flag: '🇹🇼', active: false },
];

interface LanguageSwitcherProps {
  /** 是否紧凑模式（仅图标） */
  compact?: boolean;
}

export default function LanguageSwitcher({ compact = false }: LanguageSwitcherProps) {
  const { i18n } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const currentLang = LANGUAGES.find(l => l.code === i18n.language) || LANGUAGES[0];
  const activeLanguages = LANGUAGES.filter(l => l.active);

  // 点击外部关闭
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [isOpen]);

  const handleSelect = (code: string, active: boolean) => {
    if (!active) return; // 未启用的语言不可选
    i18n.changeLanguage(code);
    setIsOpen(false);
  };

  return (
    <div ref={panelRef} className="relative">
      {/* 触发按钮 */}
      <motion.button
        whileTap={{ scale: 0.9 }}
        onClick={() => setIsOpen(!isOpen)}
        className={`
          flex items-center gap-1.5 rounded-lg transition-colors
          ${compact
            ? 'w-9 h-9 justify-center text-text-secondary hover:text-text-primary hover:bg-black/[0.04]'
            : 'px-2.5 py-1.5 text-text-secondary hover:text-text-primary hover:bg-black/[0.04]'
          }
        `}
        title={currentLang.name}
      >
        <Globe size={compact ? 18 : 16} strokeWidth={1.5} />
        {!compact && (
          <span className="text-xs font-medium">{currentLang.flag}</span>
        )}
      </motion.button>

      {/* 下拉面板 */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 8, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-full mt-2 w-52 bg-white rounded-xl shadow-lg border border-gray-100 py-2 z-50 overflow-hidden"
          >
            {/* 当前语言标题 */}
            <div className="px-3 py-2 border-b border-gray-100">
              <p className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                {i18n.language === 'zh-CN' ? '语言 / Language' : 'Language'}
              </p>
            </div>

            {/* 语言列表 */}
            {activeLanguages.map((lang) => (
              <button
                key={lang.code}
                onClick={() => handleSelect(lang.code, lang.active)}
                className={`
                  w-full flex items-center gap-3 px-3 py-2.5 text-sm transition-colors
                  ${i18n.language === lang.code
                    ? 'bg-cyan-50 text-cyan-700'
                    : 'text-gray-700 hover:bg-gray-50'
                  }
                  ${!lang.active ? 'opacity-40 cursor-not-allowed' : ''}
                `}
                disabled={!lang.active}
              >
                <span className="text-lg">{lang.flag}</span>
                <span className="flex-1 text-left font-medium">{lang.name}</span>
                {i18n.language === lang.code && (
                  <Check size={14} className="text-cyan-600" />
                )}
              </button>
            ))}

            {/* 分隔线 + 即将推出 */}
            <div className="border-t border-gray-100 mt-1 pt-1">
              <div className="px-3 py-1.5">
                <p className="text-[10px] text-gray-300 text-center">Coming Soon</p>
              </div>
              {LANGUAGES.filter(l => !l.active).map((lang) => (
                <button
                  key={lang.code}
                  disabled
                  className="w-full flex items-center gap-3 px-3 py-2 text-sm text-gray-300 cursor-not-allowed opacity-50"
                >
                  <span className="text-lg grayscale">{lang.flag}</span>
                  <span className="flex-1 text-left">{lang.name}</span>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
