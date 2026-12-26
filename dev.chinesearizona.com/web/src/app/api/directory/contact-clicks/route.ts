import { NextRequest, NextResponse } from 'next/server';

import { isContactAction, recordBusinessContactClick } from '@/lib/business-leads';
import { isMetricContext } from '@/lib/directory-metrics';
import { acceptsDirectoryMetrics, readMetricBody, recordDirectoryMetric } from '@/lib/directory-metrics.server';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';

const SLUG_PATTERN = /^[a-z0-9][a-z0-9-]{0,199}$/;

export async function POST(request: NextRequest) {
  if (!acceptsDirectoryMetrics(request)) return NextResponse.json({ recorded: false });
  const visitorAddress = getClientAddress(request);
  if (!checkRateLimit('contact-clicks:' + visitorAddress, 60, 60_000)) {
    return NextResponse.json({ recorded: false }, { status: 429 });
  }

  const body = await readMetricBody(request);
  const businessSlug = typeof body?.businessSlug === 'string' ? body.businessSlug.trim() : '';
  const action = body?.action;
  if (!body || !SLUG_PATTERN.test(businessSlug) || !isContactAction(action) || !isMetricContext(body) ||
      Object.keys(body).some((key) => !['businessSlug', 'action', 'surface', 'locale', 'source', 'campaign'].includes(key))) {
    return NextResponse.json({ recorded: false }, { status: 400 });
  }

  try {
    const result = await recordBusinessContactClick({ businessSlug, action, visitorAddress });
    if (result.recorded) await recordDirectoryMetric(request, `${action}_tap`, body);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ recorded: false }, { status: 503 });
  }
}
