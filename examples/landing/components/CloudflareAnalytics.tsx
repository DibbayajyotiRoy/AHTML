'use client';

import Script from 'next/script';
import { useEffect, useState } from 'react';

export default function CloudflareAnalytics() {
  const [enabled, setEnabled] = useState(false);
  const token = process.env.NEXT_PUBLIC_CLOUDFLARE_ANALYTICS_TOKEN;

  useEffect(() => {
    setEnabled(process.env.NODE_ENV === 'production' && Boolean(token) && navigator.doNotTrack !== '1');
  }, [token]);

  if (!enabled || !token) return null;
  return (
    <Script
      defer
      strategy="afterInteractive"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token, spa: true })}
    />
  );
}
