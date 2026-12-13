import type { Metadata } from 'next';
import { Bricolage_Grotesque, Inter, JetBrains_Mono } from 'next/font/google';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import AnalyticsBridge from '@/components/AnalyticsBridge';
import CloudflareAnalytics from '@/components/CloudflareAnalytics';
import { SITE_URL, GITHUB_URL, NPM_URL, SITE_DESCRIPTION, CREATOR, PERSON_ID, SOFTWARE_ID, ldJson } from '@/lib/site';
import './globals.css';

const bricolage = Bricolage_Grotesque({ subsets: ['latin'], variable: '--font-bricolage', display: 'swap', axes: ['opsz'] });
const inter = Inter({ subsets: ['latin'], variable: '--font-inter', display: 'swap' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-jbmono', display: 'swap', weight: ['400', '500', '700'] });

export const metadata: Metadata = {
  title: { default: 'AHTML: make your site ready for AI agents', template: '%s | AHTML' },
  description: SITE_DESCRIPTION,
  metadataBase: new URL(SITE_URL),
  applicationName: 'AHTML',
  authors: [{ name: CREATOR.name, url: CREATOR.about }],
  creator: CREATOR.name,
  publisher: CREATOR.name,
  keywords: ['agent-readable web', 'AHTML', 'AI agents', 'MCP', 'OpenAPI', 'llms.txt', 'GEO', 'AEO', 'AI search', 'agent SDK'],
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
  openGraph: {
    title: 'AHTML: make your site ready for AI agents',
    description: SITE_DESCRIPTION,
    url: SITE_URL,
    siteName: 'AHTML',
    type: 'website',
    locale: 'en_US',
  },
  twitter: { card: 'summary_large_image', title: 'AHTML: make your site ready for AI agents', description: SITE_DESCRIPTION },
  alternates: {
    canonical: '/',
    types: {
      'application/ahtml+text': '/ahtml',
      'application/ahtml+json': '/ahtml?fmt=json',
      'application/mcp+json': '/ahtml/mcp.json',
      'application/openapi+json': '/ahtml/openapi.json',
      'text/markdown': '/llms.txt',
    },
  },
};

const jsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Person', '@id': PERSON_ID, name: CREATOR.name, url: CREATOR.site, sameAs: CREATOR.sameAs, jobTitle: 'Software developer', knowsAbout: ['AI agents', 'Model Context Protocol', 'llms.txt', 'Agent-readable websites'] },
    {
      '@type': 'WebSite', '@id': `${SITE_URL}/#website`, url: SITE_URL, name: 'AHTML', description: SITE_DESCRIPTION,
      inLanguage: 'en', author: { '@id': PERSON_ID }, publisher: { '@id': PERSON_ID },
    },
    {
      '@type': ['SoftwareApplication', 'SoftwareSourceCode'], '@id': SOFTWARE_ID, name: 'AHTML', url: SITE_URL,
      description: SITE_DESCRIPTION, codeRepository: GITHUB_URL, programmingLanguage: ['TypeScript', 'Python'],
      license: 'https://opensource.org/licenses/MIT', applicationCategory: 'DeveloperApplication',
      operatingSystem: 'Cross-platform', downloadUrl: 'https://www.npmjs.com/package/@ahtmljs/next',
      author: { '@id': PERSON_ID }, creator: { '@id': PERSON_ID }, publisher: { '@id': PERSON_ID },
      sameAs: [GITHUB_URL, NPM_URL], offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${bricolage.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <a className="skip-link" href="#main">Skip to content</a>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ldJson(jsonLd) }} />
        <Header />
        {children}
        <Footer />
        <AnalyticsBridge />
        <CloudflareAnalytics />
      </body>
    </html>
  );
}
