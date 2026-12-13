import { makeHandlers } from '@/lib/counter';

export const dynamic = 'force-dynamic';
export const { POST, GET } = makeHandlers('presence');
