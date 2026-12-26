import { NextRequest, NextResponse } from 'next/server';

import { requireApiUser, withApiAuthSession } from '@/lib/api-auth';
import { autoApproveClaimIfEligible } from '@/lib/claim-auto-approval';
import { notifyAdminOfBusinessClaim } from '@/lib/claim-notifications';
import { parseBusinessPhotoSet } from '@/lib/business-media';
import { submitBusinessClaim } from '@/lib/directory-moderation';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';
import { recordAnalyticsEvent } from '@/lib/runtime-store';
import { withLocale } from '@/lib/routing';

export async function POST(request: NextRequest) {
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const unavailable = {
    message: locale === 'zh'
      ? '目前無法確認收到申請，請稍後再試。'
      : 'We could not confirm your request. Please try again later.',
  };
  if (isReadOnlyDirectory()) return NextResponse.json(unavailable, { status: 503 });
  const auth = await requireApiUser(
    request,
    locale,
    locale === 'zh' ? '提交商家認領或新增申請' : 'claim or add a business'
  );
  if (auth.response) {
    return auth.response;
  }
  const json = (body: unknown, init?: ResponseInit) =>
    withApiAuthSession(NextResponse.json(body, init), auth);

  if (!auth.profile?.id) return json(unavailable, { status: 503 });
  const key = auth.profile.id;
  if (!checkRateLimit(`business-claim:${key}`, 8, 60_000)) {
    return json(
      {
        message:
          locale === 'zh'
            ? '提交次數過多，請稍候一下再試。'
            : 'Too many submissions. Please wait a moment and try again.',
      },
      { status: 429 }
    );
  }

  const body = (await request.json().catch(() => null)) as null | {
    businessSlug?: string;
    businessName?: string;
    claimantName?: string;
    email?: string;
    category?: string;
    city?: string;
    details?: string;
    heroImage?: string;
    gallery?: string;
  };

  if (!body || typeof body.businessName !== 'string' || !body.businessName.trim() ||
    typeof body.claimantName !== 'string' || !body.claimantName.trim() ||
    typeof body.email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim()) ||
    [body.businessName, body.claimantName, body.email, body.businessSlug, body.category, body.city]
      .some((value) => value !== undefined && (typeof value !== 'string' || value.length > 254)) ||
    [body.details, body.heroImage, body.gallery]
      .some((value) => value !== undefined && (typeof value !== 'string' || value.length > 6000))) {
    return json(
      { message: locale === 'zh' ? '缺少必填欄位。' : 'Missing required fields.' },
      { status: 400 }
    );
  }

  let photos;
  try {
    photos = parseBusinessPhotoSet(
      {
        heroImage: body.heroImage,
        galleryText: body.gallery,
      },
      locale
    );
  } catch {
    return json({ message: locale === 'zh' ? '請檢查照片網址。' : 'Check the photo links and try again.' }, { status: 400 });
  }

  let claim;
  try {
    claim = await submitBusinessClaim({
      businessSlug: body.businessSlug,
      businessName: body.businessName,
      claimantName: body.claimantName,
      email: body.email,
      profileId: auth.profile.id,
      category: body.category,
      city: body.city,
      details: body.details,
      heroImage: photos.heroImage,
      gallery: photos.gallery,
    });
  } catch {
    return json(unavailable, { status: 503 });
  }

  try {
    recordAnalyticsEvent('claim_submission', claim.businessSlug ?? 'new-business', '/add-business');
  } catch {
    // Analytics cannot change a saved request.
  }

  // Instant approval (#537) when the owner signed in with Google using the
  // listing's email on record. Only the token Supabase validated for this
  // user is used; the request is never re-read for a token here.
  const approvedSlug = auth.user
    ? await autoApproveClaimIfEligible({ user: auth.user, accessToken: auth.accessToken, claim })
    : null;

  // Best effort: the claim is saved even if this email fails or email is off (#464).
  await notifyAdminOfBusinessClaim(claim, { autoApproved: Boolean(approvedSlug) }).catch(() => undefined);

  if (approvedSlug) {
    return json({
      autoApproved: true,
      dashboardHref: withLocale(locale, `/dashboard?business=${encodeURIComponent(approvedSlug)}&claim=approved`),
      message:
        locale === 'zh'
          ? '已核准：你登入的 Email 與這家商家公開的 Email 相同。商家已經在你的商家後台，接下來可以更新資料。'
          : 'Approved: you signed in with the email address published for this business. The listing is now in your dashboard, ready for your updates.',
    });
  }

  // A request without a listing is a new business, not a claim (#469).
  const isClaim = Boolean(claim.businessSlug);
  return json({
    message: isClaim
      ? locale === 'zh'
        ? '已收到你的認領申請。我們會人工審核，通常在一個工作天內完成。核准後，這家商家會出現在你的商家後台。'
        : 'Claim request received. We review every claim by hand, usually within one business day. Once it is approved, the listing appears in your dashboard.'
      : locale === 'zh'
        ? '已收到你的新增商家申請。我們會人工審核，通常在一個工作天內完成。核准後，商家會上架並出現在你的商家後台。'
        : 'New business request received. We review every request by hand, usually within one business day. Once it is approved, the listing goes live and appears in your dashboard.',
  });
}
