import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { PAGE_TITLES } from '@/lib/constants';

export function usePageTitle() {
  const location = useLocation();
  useEffect(() => {
    const title = PAGE_TITLES[location.pathname];
    if (title) {
      document.title = `${title} · WOPC创业家`;
    }
  }, [location.pathname]);
}

export default usePageTitle;
