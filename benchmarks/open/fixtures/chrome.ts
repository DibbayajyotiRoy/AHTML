/**
 * Shared page chrome for the hand-written fixtures: the head metadata, trackers, nav, footer and cookie
 * banner that real pages carry and that every raw-HTML token budget pays for. Same spirit as the chrome in
 * examples/benchmark/src/corpus.ts.
 */
export interface PageOpts {
  lang?: string;
  title: string;
  description: string;
  canonical: string;
  ogType: string;
  siteName: string;
  /** JSON-LD objects, serialised minified (the generous case for JSON-LD token cost). */
  jsonLd?: object[];
  brand: string;
  navLinks: string[];
  footerCols: Record<string, string[]>;
  body: string;
  extraHead?: string;
}

const trackers = (id: string) => `<script>(function(){window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');})();</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=${id}"></script>
<script>!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','000000000000000');fbq('track','PageView');</script>
<script>(function(h,o,t,j,a,r){h.hj=h.hj||function(){(h.hj.q=h.hj.q||[]).push(arguments)};h._hjSettings={hjid:0,hjsv:6};a=o.getElementsByTagName('head')[0];r=o.createElement('script');r.async=1;r.src=t+h._hjSettings.hjid+j+h._hjSettings.hjsv;a.appendChild(r);})(window,document,'https://static.hotjar.com/c/hotjar-','.js?sv=');</script>`;

export function page(o: PageOpts): string {
  const ld = (o.jsonLd ?? []).map((j) => `<script type="application/ld+json">${JSON.stringify(j)}</script>`).join('\n');
  const cols = Object.entries(o.footerCols)
    .map(([h, ls]) => `<div class="footer-col"><h4>${h}</h4><ul>${ls.map((l) => `<li><a href="/${l.toLowerCase().replace(/\W+/g, '-')}">${l}</a></li>`).join('')}</ul></div>`)
    .join('\n    ');
  return `<!DOCTYPE html>
<html lang="${o.lang ?? 'en'}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${o.title}</title>
<meta name="description" content="${o.description}" />
<meta name="robots" content="index, follow, max-image-preview:large" />
<meta name="theme-color" content="#111111" />
<meta property="og:type" content="${o.ogType}" />
<meta property="og:site_name" content="${o.siteName}" />
<meta property="og:title" content="${o.title}" />
<meta property="og:description" content="${o.description}" />
<meta property="og:image" content="https://cdn.example.com/og/${o.canonical.split('/').pop()}.jpg" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="canonical" href="${o.canonical}" />
<link rel="preconnect" href="https://cdn.example.com" crossorigin />
<link rel="preconnect" href="https://www.googletagmanager.com" />
<link rel="stylesheet" href="/static/css/main.7c1e.css" />
<link rel="stylesheet" href="/static/css/page.2d9a.css" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="manifest" href="/manifest.webmanifest" />
${o.extraHead ?? ''}
${ld}
${trackers('G-XXXXXXXXXX')}
<script>window.__INITIAL_STATE__ = {"user":{"id":"anon","segments":["returning","eu"]},"ab":{"layout":"B"},"flags":{"newNav":true,"stickyCta":true}};</script>
</head>
<body class="theme-light">
<div class="cookie-banner" role="dialog" aria-label="Cookie consent"><p>We use cookies to personalise content and ads. <a href="/cookies">Cookie policy</a></p><button>Accept all</button><button>Reject non-essential</button><button>Manage</button></div>
<header class="site-header">
  <a class="logo" href="/">${o.brand}</a>
  <nav class="primary-nav" aria-label="Primary"><ul>${o.navLinks.map((l) => `<li><a href="/${l.toLowerCase().replace(/\W+/g, '-')}">${l}</a></li>`).join('')}</ul></nav>
  <form class="search" role="search" action="/search"><input type="search" name="q" placeholder="Search" /><button>Search</button></form>
  <div class="utility"><a href="/account">Account</a><a href="/cart">Cart (0)</a></div>
</header>
${o.body}
<footer class="site-footer">
  <div class="footer-grid">
    ${cols}
  </div>
  <p class="copyright">&copy; 2026 ${o.brand}. All rights reserved. <a href="/privacy">Privacy</a> <a href="/terms">Terms</a> <a href="/cookies">Cookie settings</a></p>
</footer>
<script src="/static/js/app.7c1e.js" defer></script>
<script>(function(){var i=document.createElement('script');i.async=true;i.src='https://js.intercomcdn.com/widget.js';document.head.appendChild(i);})();</script>
</body>
</html>`;
}
