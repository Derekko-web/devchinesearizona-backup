import type { NextRequest } from 'next/server';
import { handleLocalAuth } from '@/lib/local-auth';

export const dynamic = 'force-dynamic';

async function handler(request: NextRequest, context: { params: Promise<{ endpoint: string }> }) {
  const { endpoint } = await context.params;
  return handleLocalAuth(request, endpoint);
}

export { handler as GET, handler as POST, handler as PUT };
