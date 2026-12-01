import { a2aRoute } from '@/lib/a2a';

export const GET = (req: Request) => a2aRoute(req).GET(req);
