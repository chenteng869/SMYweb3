import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import zhCN from './zh-CN.json';
import zhTW from './zh-TW.json';
import enUS from './en-US.json';

// 从 localStorage 读取用户语言偏好（默认中文）
const savedLocale = typeof window !== 'undefined'
  ? localStorage.getItem('wopc_locale') || 'zh-CN'
  : 'zh-CN';

i18n.use(initReactI18next).init({
  resources: {
    'zh-CN': { translation: zhCN },
    'zh-TW': { translation: zhTW },
    'en-US': { translation: enUS },
  },
  lng: savedLocale,
  fallbackLng: 'zh-CN',
  interpolation: {
    // 使用单花括号 {var} 插值（与项目内大部分 locale 文案一致）
    prefix: '{',
    suffix: '}',
    escapeValue: false, // React 已做 XSS 防护
  },
});

// 语言变更时同步到 localStorage 和 <html lang>
i18n.on('languageChanged', (lng) => {
  if (typeof window !== 'undefined') {
    localStorage.setItem('wopc_locale', lng);
    document.documentElement.lang = lng;
  }
});

export default i18n;
