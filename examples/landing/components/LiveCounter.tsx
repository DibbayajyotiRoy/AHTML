'use client';

import { useEffect, useRef, useState } from 'react';

type Counts = { visitors: number; live: number };
const BEAT_MS = 25_000;

function clientId(): string {
  let id = localStorage.getItem('ahtml_cid');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('ahtml_cid', id); }
  return id;
}

const post = (url: string, body: object) =>
  fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), keepalive: true })
    .then((r) => (r.ok ? (r.json() as Promise<Partial<Counts> & { skipped?: boolean }>) : null));

export default function LiveCounter() {
  const [counts, setCounts] = useState<Counts | null>(null);
  const first = useRef(true);
  // Region is announced once on first render; afterwards it is hidden from AT updates.
  const [quiet, setQuiet] = useState(false);

  useEffect(() => {
    if (navigator.webdriver) return;
    let id: string;
    let timer: ReturnType<typeof setInterval> | undefined;
    try { id = clientId(); } catch { return; }
    const apply = (c: Partial<Counts> | null) => {
      if (c && typeof c.visitors === 'number' && typeof c.live === 'number') setCounts({ visitors: c.visitors, live: c.live });
    };
    const beat = () => post('/api/presence', { id }).then(apply).catch(() => {});
    const start = () => { beat(); timer = setInterval(beat, BEAT_MS); };
    const stop = () => { clearInterval(timer); timer = undefined; };
    const onVis = () => (document.visibilityState === 'visible' ? !timer && start() : stop());
    const leave = () => navigator.sendBeacon('/api/presence', new Blob([JSON.stringify({ id, leave: true })], { type: 'application/json' }));

    try {
      const day = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem('ahtml_visit_day') !== day) {
        post('/api/visit', { id }).then((c) => { if (c) localStorage.setItem('ahtml_visit_day', day); }).catch(() => {});
      }
    } catch { /* storage blocked */ }

    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('pagehide', leave);
    return () => { stop(); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('pagehide', leave); };
  }, []);

  useEffect(() => {
    if (counts && first.current) { first.current = false; const t = setTimeout(() => setQuiet(true), 1000); return () => clearTimeout(t); }
  }, [counts]);

  // Reserve the line so the footer does not grow when the counts arrive.
  if (!counts) return <p className="live-counter" aria-hidden="true" />;
  return (
    <p className="live-counter" aria-live={quiet ? 'off' : 'polite'}>
      <span className="live-dot" aria-hidden="true" />
      {counts.live.toLocaleString('en-US')} viewing now · {counts.visitors.toLocaleString('en-US')} visitors
    </p>
  );
}
