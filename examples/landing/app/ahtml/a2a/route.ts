import { a2aRoute } from '@/lib/a2a';

// More specific than the app/ahtml/[[...path]] catch-all, so Next matches this first.
export const GET = (req: Request) => a2aRoute(req).GET(req);
export const POST = (req: Request) => a2aRoute(req).POST(req);
