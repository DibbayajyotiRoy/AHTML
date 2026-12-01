import Link from 'next/link';
import LiveCounter from '@/components/LiveCounter';
import { FOOTER_GROUPS, GITHUB_URL } from '@/lib/site';

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="wrap">
        <p className="footer-big">Open spec.<br /><span>Read the source.</span></p>
        <div className="footer-links">
          {FOOTER_GROUPS.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h2>{group.title}</h2>
              {group.links.map((link) => link.href.startsWith('http')
                ? <a key={link.href} href={link.href} rel="noreferrer noopener">{link.label}</a>
                : <Link key={link.href} href={link.href}>{link.label}</Link>)}
            </nav>
          ))}
        </div>
        <div className="footer-base">
          <span>MIT license. Open spec.</span>
          <LiveCounter />
          <span>&copy; {new Date().getFullYear()} <a href={GITHUB_URL} rel="noreferrer noopener">AHTML contributors</a></span>
        </div>
      </div>
    </footer>
  );
}
