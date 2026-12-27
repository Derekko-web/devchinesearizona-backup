import { NextRequest, NextResponse } from 'next/server';

import { requireApiUser, withApiAuthSession } from '@/lib/api-auth';
import { commitCorrectionReview } from '@/lib/directory-correction-store';
import { isArizonaCorrectionRequest, parseCorrectionReview, readCorrectionBody } from '@/lib/directory-corrections';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const auth = await requireApiUser(request, locale, locale === 'zh' ? '審核商家資料' : 'review corrections');
  if (auth.response) return auth.response;
  const reply = (status: number, en: string, zh: string) =>
    withApiAuthSession(NextResponse.json({ message: locale === 'zh' ? zh : en }, { status }), auth);
  if (!auth.profile || !['admin', 'moderator'].includes(auth.profile.role) ||
    auth.user.app_metadata?.role !== auth.profile.role) {
    return reply(403, 'Staff access required.', '僅限審核人員。');
  }
  const unavailable = () => reply(503, 'Could not confirm the decision. Reload before retrying.',
    '無法確認審核結果，請重新載入後再試。');
  if (isReadOnlyDirectory() || !isArizonaCorrectionRequest(request)) return unavailable();
  if (!checkRateLimit('review-correction:' + auth.profile.id, 30, 60_000)) {
    return reply(429, 'Please wait a minute and try again.', '請稍等一分鐘再試。');
  }
  const review = parseCorrectionReview(await readCorrectionBody(request), locale);
  if (!review) return reply(400, 'Check the verified value and evidence.', '請確認更正內容和查證依據。');
  try {
    const result = await commitCorrectionReview(review, auth.profile.id);
    if (result === 'override') return reply(409,
      'A directory override controls this field. Resolve the override before applying this change.',
      '此欄位受目錄的手動設定控制，請先處理該設定。');
    if (result === 'conflict') return reply(409,
      'This report was reviewed or the field has changed. Reload and compare the published value.',
      '此回報已審核或欄位已變更。請重新載入並核對目前資料。');
  } catch {
    return unavailable();
  }
  if (review.decision === 'verified') return reply(200, 'Recheck recorded.', '已記錄重新核對結果。');
  return review.decision === 'applied'
    ? reply(200, 'Correction published and recorded.', '已更新頁面並記錄更正內容。')
    : reply(200, 'Report dismissed. The listing is unchanged.', '已駁回此回報，商家資料未變更。');
}
