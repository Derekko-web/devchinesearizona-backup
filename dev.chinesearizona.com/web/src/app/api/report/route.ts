import { NextRequest, NextResponse } from 'next/server';

import { requireApiUser, withApiAuthSession } from '@/lib/api-auth';
import { submitModerationReport } from '@/lib/directory-moderation';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { untagged } from '@/lib/directory-metrics';
import { recordDirectoryMetric } from '@/lib/directory-metrics.server';
import type { ModerationReport } from '@/lib/types';

export async function POST(request: NextRequest) {
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const auth = await requireApiUser(
    request,
    locale,
    locale === 'zh' ? '送出檢舉' : 'submit a report'
  );
  if (auth.response) {
    return auth.response;
  }
  const json = (body: unknown, init?: ResponseInit) =>
    withApiAuthSession(NextResponse.json(body, init), auth);

  const key = auth.user?.id ?? 'unknown';
  if (!checkRateLimit(`report:${key}`, 10, 60_000)) {
    return json(
      {
        message:
          locale === 'zh'
            ? '這個 IP 的檢舉次數過多，請稍候再試。'
            : 'Too many reports from this IP. Please wait and try again.',
      },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as null | {
    entitySlug?: string;
    entityType?: ModerationReport['entityType'];
    reason?: string;
  };
  if (!body || typeof body.entitySlug !== 'string' || !body.entitySlug.trim() || body.entitySlug.length > 200 ||
    (body.entityType !== undefined && !['business', 'review', 'community_post'].includes(body.entityType)) ||
    typeof body.reason !== 'string' || !['spam', 'unsafe', 'incorrect'].includes(body.reason)) {
    return json(
      { message: locale === 'zh' ? '缺少檢舉必填資訊。' : 'Missing required report details.' },
      { status: 400 }
    );
  }

  try {
    await submitModerationReport({
      entitySlug: body.entitySlug,
      entityType: body.entityType,
      reason: body.reason,
    });
  } catch {
    return json({
      message: locale === 'zh' ? '目前無法確認收到檢舉，請稍後再試。' : 'We could not confirm your report. Please try again later.',
    }, { status: 503 });
  }
  await recordDirectoryMetric(request, 'report_submission', {
    locale, surface: body.entityType === 'business' ? 'listing' : 'community', ...untagged,
  });

  return json({
    message:
      locale === 'zh'
        ? '已收到檢舉，審核佇列已更新。'
        : 'Report received. The moderation queue has been updated.',
  });
}
