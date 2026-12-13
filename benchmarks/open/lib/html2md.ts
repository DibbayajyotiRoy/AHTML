/**
 * Readability-style HTML -> Markdown, in ~80 lines, zero dependencies.
 *
 * NOT Mozilla Readability and NOT Turndown. It approximates what "reader mode"
 * and HTML->Markdown fetchers (Jina Reader, Cloudflare Markdown for Agents) do:
 *   1. drop <head>, scripts, styles, svg, comments;
 *   2. keep only <main> (else <article>, else <body>);
 *   3. drop navigation chrome (nav, footer, aside, search forms, and elements whose
 *      class/id looks like nav/footer/related/promo/newsletter/comments/cookie/share/ads);
 *   4. convert headings, lists, tables, links, emphasis, code; drop images and inputs;
 *   5. decode entities, collapse whitespace.
 * Real tools differ at the edges; this is a deterministic stand-in so the benchmark
 * needs no extra dependency and anyone can read the conversion rules.
 */

const CHROME_CLASS = /\b(?:nav|navbar|navigation|breadcrumbs?|footer|related|promo|newsletter|comments?|cookie|share|advert|ads?|sidebar|toc)\b/i;

/** Remove every element whose opening tag matches `open`, honouring nesting of the same tag name. */
function removeBalanced(html: string, open: RegExp): string {
  let out = html;
  for (;;) {
    const m = open.exec(out);
    if (!m) return out;
    const tag = m[1]!.toLowerCase();
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    re.lastIndex = m.index + m[0].length;
    let depth = 1;
    let end = out.length;
    for (let t = re.exec(out); t; t = re.exec(out)) {
      depth += t[1] ? -1 : t[0].endsWith('/>') ? 0 : 1;
      if (depth === 0) { end = t.index + t[0].length; break; }
    }
    out = out.slice(0, m.index) + out.slice(end);
  }
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', euro: '€', pound: '£', copy: '©' };
const decode = (s: string) =>
  s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === '#') return String.fromCodePoint(e[1]!.toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return ENT[e.toLowerCase()] ?? m;
  });

export function htmlToMarkdown(html: string): string {
  let h = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<head[\s\S]*?<\/head>/gi, '')
    .replace(/<(script|style|noscript|svg|template|iframe)\b[\s\S]*?<\/\1>/gi, '');

  const body = /<main\b[\s\S]*?<\/main>/i.exec(h) ?? /<article\b[\s\S]*?<\/article>/i.exec(h) ?? /<body\b[\s\S]*?<\/body>/i.exec(h);
  h = body ? body[0] : h;

  h = removeBalanced(h, /<(nav|footer|aside)\b[^>]*>/i);
  h = removeBalanced(h, /<(form)\b[^>]*role=["']search["'][^>]*>/i);
  h = removeBalanced(h, new RegExp(`<([a-z0-9]+)\\b[^>]*\\b(?:class|id)=["'][^"']*${CHROME_CLASS.source}[^"']*["'][^>]*>`, 'i'));

  // Browsers collapse whitespace outside <pre>; do the same so table cells stay on one line.
  const pres: string[] = [];
  h = h
    .replace(/<pre\b[^>]*>([\s\S]*?)<\/pre>/gi, (_, c: string) => `\u0000${pres.push('\n```\n' + decode(c.replace(/<[^>]+>/g, '')).trim() + '\n```\n') - 1}\u0000`)
    .replace(/\s+/g, ' ')
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n: string, c: string) => `\n\n${'#'.repeat(+n)} ${c.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<a\b[^>]*href=["']([^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi, (_, href: string, t: string) => {
      const text = t.replace(/<[^>]+>/g, '').trim();
      return text ? `[${text}](${href})` : '';
    })
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**')
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, '*$2*')
    .replace(/<code\b[^>]*>([\s\S]*?)<\/code>/gi, '`$1`')
    .replace(/<(img|input|hr)\b[^>]*>/gi, '')
    .replace(/<li\b[^>]*>/gi, '\n- ')
    .replace(/<(td|th)\b[^>]*>/gi, ' | ')
    .replace(/<dt\b[^>]*>/gi, '\n')
    .replace(/<dd\b[^>]*>/gi, ': ')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|section|article|header|main|ul|ol|table|thead|tbody|tr|dl|figure|figcaption|form|details|summary|blockquote|fieldset|label|button|select|option|time|small)\b[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '');

  return decode(h)
    .replace(/\u0000(\d+)\u0000/g, (_, i: string) => pres[+i]!)
    .split('\n')
    .map((l) => l.replace(/[ \t]+/g, ' ').trim())
    .filter((l) => !/^[-|]$/.test(l)) // empty bullets / empty table cells left by image-only <li>
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim() + '\n';
}
