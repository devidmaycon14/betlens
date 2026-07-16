'use client';

import { useEffect } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';

const LAST_PAGE_KEY = 'betlens:last-page';
const INTERNAL_NAV_KEY = 'betlens:internal-navigation';
const RESTORED_KEY = 'betlens:restored-current-load';

function isSafePath(value: string | null) {
  return Boolean(value && value.startsWith('/') && !value.startsWith('//'));
}

export function RouteMemory() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const router = useRouter();

  useEffect(() => {
    function markInternalNavigation(event: MouseEvent) {
      const target = event.target as HTMLElement | null;
      const link = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!link) return;

      try {
        const url = new URL(link.href);
        if (url.origin === window.location.origin) {
          sessionStorage.setItem(INTERNAL_NAV_KEY, '1');
        }
      } catch {
        // Ignore malformed links.
      }
    }

    document.addEventListener('click', markInternalNavigation, true);
    return () => document.removeEventListener('click', markInternalNavigation, true);
  }, []);

  useEffect(() => {
    const query = searchParams.toString();
    const currentPath = pathname + (query ? '?' + query : '');
    const internalNavigation = sessionStorage.getItem(INTERNAL_NAV_KEY) === '1';
    const alreadyRestored = sessionStorage.getItem(RESTORED_KEY) === '1';

    sessionStorage.removeItem(INTERNAL_NAV_KEY);

    if (pathname === '/' && !internalNavigation && !alreadyRestored) {
      const lastPage = sessionStorage.getItem(LAST_PAGE_KEY);
      if (isSafePath(lastPage) && lastPage !== '/' && lastPage !== currentPath) {
        sessionStorage.setItem(RESTORED_KEY, '1');
        router.replace(lastPage as string);
        return;
      }
    }

    if (isSafePath(currentPath)) {
      sessionStorage.setItem(LAST_PAGE_KEY, currentPath);
    }
  }, [pathname, router, searchParams]);

  return null;
}
