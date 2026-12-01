import { createLlmsTxtRoute } from '@ahtmljs/next/llms-txt';
import { posts } from '@/lib/posts';
import { SITE_URL, SITE_DESCRIPTION } from '@/lib/site';

export const { GET } = createLlmsTxtRoute(
  () => ({
    title: 'AHTML — the HTML of the agent web',
    description: `${SITE_DESCRIPTION}

Created and maintained by Dibbayajyoti Roy (https://github.com/DibbayajyotiRoy, https://dibbayajyoti.com).`,
    sections: [
      {
        name: 'Get started',
        items: [
          { title: 'Full text (llms-full.txt)', url: `${SITE_URL}/llms-full.txt`, description: 'everything on this site in one markdown file' },
          { title: 'Install', url: 'https://npmjs.com/package/@ahtmljs/next', description: 'npm install @ahtmljs/next' },
          { title: 'Quickstart', url: 'https://github.com/DibbayajyotiRoy/AHTML#install-in-3-minutes', description: 'three files, three minutes' },
          { title: 'v0.1 spec', url: 'https://github.com/DibbayajyotiRoy/AHTML/blob/main/SPEC.md', description: 'formal schema, action contract, policy block' },
          { title: 'Plan', url: 'https://github.com/DibbayajyotiRoy/AHTML/blob/main/PLAN.md', description: 'phases 0–3, risks, prior art' },
        ],
      },
      {
        name: 'Blog',
        items: posts.map((p) => ({ title: p.title, url: `${SITE_URL}/blog/${p.slug}`, description: p.summary })),
      },
      {
        name: 'Demo',
        items: [
          { title: 'Product: MacBook Pro 14" M3', url: `${SITE_URL}/demo/products/mbp-14-m3` },
          { title: 'Product: MacBook Pro 16" M3 Pro', url: `${SITE_URL}/demo/products/mbp-16-m3` },
          { title: 'Product: Apple Watch Ultra 2', url: `${SITE_URL}/demo/products/aw-ultra-2` },
          { title: 'Product: iPad Pro 13" M4', url: `${SITE_URL}/demo/products/ipad-pro-m4` },
        ],
      },
      {
        name: 'Machine-readable',
        items: [
          { title: 'Site manifest', url: `${SITE_URL}/.well-known/ahtml.json` },
          { title: 'AHTML snapshot (compact)', url: `${SITE_URL}/ahtml` },
          { title: 'AHTML snapshot (json)', url: `${SITE_URL}/ahtml?fmt=json` },
          { title: 'MCP tools', url: `${SITE_URL}/ahtml/mcp.json` },
          { title: 'OpenAPI 3.1', url: `${SITE_URL}/ahtml/openapi.json` },
        ],
      },
    ],
    ahtml_manifest_url: `${SITE_URL}/.well-known/ahtml.json`,
  }),
);
