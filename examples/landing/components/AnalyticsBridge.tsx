'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { trackEvent, type AnalyticsEvent } from '@/lib/analytics';

export default function AnalyticsBridge() {
  const pathname = usePathname();

  useEffect(() => {
    function onClick(event: MouseEvent) {
      const target = event.target instanceof Element
        ? event.target.closest<HTMLElement>('[data-track-event]')
        : null;
      if (!target) return;
      const name = target.dataset.trackEvent as AnalyticsEvent | undefined;
      if (!name) return;
      const { trackEvent: _event, ...rest } = target.dataset;
      const properties = { ...rest, path: pathname };
      trackEvent(name, properties);
    }
    document.addEventListener('click', onClick);
    return () => document.removeEventListener('click', onClick);
  }, [pathname]);

  return null;
}
