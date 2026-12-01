'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { GITHUB_URL, PRIMARY_NAV } from '@/lib/site';

export default function Header() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [open]);
  return (
    <header className="site-header">
      <div className="wrap">
        <Link className="wordmark" href="/" aria-label="A/HTML home">A<i>/</i>HTML</Link>
        <button type="button" className="menu-btn" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpen((o) => !o)}>
          <span className="menu-bars" aria-hidden="true" />
          {open ? 'Close' : 'Menu'}
        </button>
        <nav id="site-nav" className="nav" aria-label="Primary" data-open={open}>
          {PRIMARY_NAV.map((item) => (
            <Link key={item.href} href={item.href} aria-current={pathname === item.href ? 'page' : undefined}>{item.label}</Link>
          ))}
          <a href={GITHUB_URL} rel="noreferrer noopener" data-track-event="github_clicked" data-location="header">GitHub</a>
          <Link className="nav-cta" href="/tools/agent-readiness" aria-current={pathname === '/tools/agent-readiness' ? 'page' : undefined}>Score your site</Link>
        </nav>
      </div>
    </header>
  );
}
