// Client-only: Next runs this file in the browser, never during `next build` or SSR.
// The key is a public ingestion key (safe to ship). Events go through the /ingest
// rewrite in next.config.mjs (EU region) so ad blockers don't drop them.
// Docs: https://posthog.com/docs/libraries/next-js
// Only the real domain counts, so local `next start` and preview hosts don't pollute the numbers.
// posthog-js is loaded after the window `load` event so it never competes with first paint.
// Events fired before it is ready are dropped (see lib/analytics.ts).
const start = () => import('posthog-js').then(({ default: posthog }) => {
  posthog.init(process.env.NEXT_PUBLIC_POSTHOG_KEY ?? 'phc_qyHT2aRErEuTFcwGZyjju6izT2EfEUWEApqtjigLPAGH', {
    api_host: '/ingest',
    ui_host: 'https://eu.posthog.com',
    defaults: '2026-05-30', // pageviews on history change (App Router navigation)
    cookieless_mode: 'always', // no cookies or storage, no consent banner; PostHog counts daily uniques server-side
    respect_dnt: true,
    person_profiles: 'identified_only',
    disable_session_recording: true,
    capture_heatmaps: true,
    capture_performance: { web_vitals: true },
    // Runs before the first $pageview, so every web event carries `site`.
    loaded: (ph) => ph.register({ site: 'ahtml-landing' }),
  });
  (window as unknown as { __phReady?: boolean }).__phReady = true;
});

if (process.env.NODE_ENV === 'production' && location.hostname === 'ahtml.dibbayajyoti.com') {
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', () => start(), { once: true });
}

export {};
