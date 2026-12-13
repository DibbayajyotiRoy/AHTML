import { createA2ARoute } from '@ahtmljs/next/a2a';
import { homeSnapshot } from '@/lib/snapshots';

// The card's `url` must be absolute and point back at this deployment, so build the
// route per request origin. Memoized so A2A tasks survive between calls on one instance.
// ponytail: dry-run only (no `invoke`); tasks are in-memory, not durable across instances.
const routes = new Map<string, ReturnType<typeof createA2ARoute>>();

export function a2aRoute(req: Request) {
  const origin = new URL(req.url).origin;
  let route = routes.get(origin);
  if (!route) {
    if (routes.size >= 8) routes.clear();
    route = createA2ARoute(() => homeSnapshot(origin), {
      url: `${origin}/ahtml/a2a`,
      provider: { organization: 'AHTML', url: 'https://github.com/DibbayajyotiRoy/AHTML' },
    });
    routes.set(origin, route);
  }
  return route;
}
