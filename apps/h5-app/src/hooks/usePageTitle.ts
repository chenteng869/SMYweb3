import { useEffect } from 'react';
import { PAGE_TITLES } from '@/lib/constants';

export function usePageTitle(title?: string, route?: string) {
  useEffect(() => {
    if (title) {
      document.title = `${title} · WOPC创业家`;
    } else if (route && PAGE_TITLES[route]) {
      document.title = `${PAGE_TITLES[route]} · WOPC创业家`;
    } else {
      document.title = 'WOPC创业家 · 萨摩亚SPV × 海购星Dapp';
    }
  }, [title, route]);
}

export default usePageTitle;
