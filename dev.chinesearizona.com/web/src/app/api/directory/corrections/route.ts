import { NextRequest, NextResponse } from 'next/server';

import { intakePostDenied, savedForReview } from '@/app/api/public-intake';
import { storeCorrection } from '@/lib/directory-correction-store';
import { isArizonaCorrectionRequest, parseCorrection, readCorrectionBody } from '@/lib/directory-corrections';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { getClientAddress } from '@/lib/request-url';

export async function POST(request: NextRequest) {
  const denied = intakePostDenied(request, '/api/directory/corrections');
  if (denied) return denied;
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const reply = (status: number, en: string, zh: string) =>
    NextResponse.json({ message: locale === 'zh' ? zh : en }, { status });
  const unavailable = () => reply(503,
    'We could not confirm your report. Please try again later.', '目前無法確認收到回報，請稍後再試。');
  if (isReadOnlyDirectory() || !isArizonaCorrectionRequest(request)) return unavailable();
  if (!checkRateLimit('directory-correction:' + getClientAddress(request), 6, 60_000)) {
    return reply(429, 'Please wait a minute and try again.', '請稍等一分鐘再試。');
  }
  const input = parseCorrection(await readCorrectionBody(request), locale);
  if (!input) return reply(400,
    'Choose a detail and describe the change. Check any link you included.',
    '請選擇項目並填寫異動內容，如有附上連結請確認網址。');
  try {
    if (!(await storeCorrection(input))) {
      return reply(404, 'This listing is no longer available.', '此商家頁面已無法使用。');
    }
  } catch {
    return unavailable();
  }
  if (isPublicIntakeOnly()) return NextResponse.json({ message: savedForReview(locale, 'correction') }, { status: 201 });
  return reply(201, 'Thanks. An editor will check this change before updating the listing.',
    '謝謝你的回報。我們會先核對資料，再更新商家頁面。');
}
