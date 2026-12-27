import { NextRequest, NextResponse } from 'next/server';

import { recordDirectoryAdEvent } from '@/lib/directory-ads';
import { acceptsDirectoryMetrics, readMetricBody } from '@/lib/directory-metrics.server';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';

export async function POST(request: NextRequest) {
  // Check the same opt-outs as ordinary directory metrics before
  // allocating rate-limit capacity, reading a body or touching credit.
  if (!acceptsDirectoryMetrics(request) || process.env.DIRECTORY_CLICK_ADS !== 'enabled') {
    return NextResponse.json({ recorded: false, billed: false });
  }
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const visitorAddress = getClientAddress(request);
  if (!checkRateLimit(`directory-ad-events:${visitorAddress}`, 180, 60_000)) {
    return NextResponse.json(
      {
        message:
          locale === 'zh'
            ? '贊助事件回報太頻繁，請稍候再試。'
            : 'Sponsored placement events are happening too quickly. Please wait and try again.',
      },
      { status: 429 }
    );
  }

  try {
    const body = await readMetricBody(request);

    if (typeof body?.businessId !== 'string' || !body.businessId || body.businessId.length > 80 ||
        typeof body.campaignId !== 'string' || !body.campaignId || body.campaignId.length > 80 ||
        (body.eventType !== 'impression' && body.eventType !== 'click') ||
        typeof body.pagePath !== 'string' || !/^\/[a-z0-9/-]{1,240}$/i.test(body.pagePath) ||
        typeof body.sessionId !== 'string' || !/^[a-z0-9_-]{1,80}$/i.test(body.sessionId)) {
      return NextResponse.json(
        {
          message:
            locale === 'zh'
              ? '缺少贊助事件資料。'
              : 'Missing sponsored placement event data.',
        },
        { status: 400 }
      );
    }

    const result = await recordDirectoryAdEvent({
      businessId: body.businessId,
      campaignId: body.campaignId,
      eventType: body.eventType,
      pagePath: body.pagePath,
      sessionId: body.sessionId,
      visitorAddress,
    });

    // This is a public tracking endpoint. Only acknowledge the event.
    return NextResponse.json({ recorded: result.recorded, billed: result.billed });
  } catch {
    return NextResponse.json(
      { message: locale === 'zh' ? '目前無法記錄贊助事件。' : 'Unable to record the sponsored placement event right now.' },
      { status: 503 }
    );
  }
}
