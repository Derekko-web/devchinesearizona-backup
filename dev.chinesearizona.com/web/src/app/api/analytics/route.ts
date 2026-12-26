import { NextRequest, NextResponse } from 'next/server';

import { isBrowserMetric, isMetricContext } from '@/lib/directory-metrics';
import { acceptsDirectoryMetrics, readMetricBody, recordDirectoryMetric } from '@/lib/directory-metrics.server';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';

export async function POST(request: NextRequest) {
  if (!acceptsDirectoryMetrics(request)) return NextResponse.json({ recorded: false });
  if (!checkRateLimit('analytics:' + getClientAddress(request), 60, 60_000)) {
    return NextResponse.json({ recorded: false }, { status: 429 });
  }

  const body = await readMetricBody(request);
  const type = body?.type;
  if (!body || !isMetricContext(body) || !isBrowserMetric(type, body) ||
      Object.keys(body).some((key) => !['type', 'surface', 'locale', 'source', 'campaign'].includes(key))) {
    return NextResponse.json({ recorded: false }, { status: 400 });
  }

  return NextResponse.json({ recorded: await recordDirectoryMetric(request, type, body) });
}
