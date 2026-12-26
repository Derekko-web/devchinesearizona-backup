import { NextRequest, NextResponse } from 'next/server';

import { requireApiUser, withApiAuthSession } from '@/lib/api-auth';
import { parseBusinessPhotoSet } from '@/lib/business-media';
import { approveBusinessClaim, rejectBusinessClaim } from '@/lib/directory-moderation';
import { isReadOnlyDirectory } from '@/lib/directory-mode';
import { resolveLocale } from '@/lib/i18n';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: NextRequest) {
  const locale = resolveLocale(request.headers.get('x-locale') ?? undefined);
  const auth = await requireApiUser(
    request,
    locale,
    locale === 'zh' ? '管理商家認領審核' : 'manage business claim approvals'
  );
  if (auth.response) {
    return auth.response;
  }

  const json = (body: unknown, init?: ResponseInit) =>
    withApiAuthSession(NextResponse.json(body, init), auth);

  if (!auth.profile || !['moderator', 'admin'].includes(auth.profile.role) ||
    auth.user.app_metadata?.role !== auth.profile.role) {
    return json(
      {
        message:
          locale === 'zh'
            ? '只有管理員或版主可以核准商家認領。'
            : 'Only moderators and admins can approve business claims.',
      },
      { status: 403 }
    );
  }

  if (isReadOnlyDirectory()) {
    return json({ message: locale === 'zh' ? '目前無法審核。' : 'Review is unavailable.' }, { status: 503 });
  }
  const key = auth.profile.id;
  if (!checkRateLimit(`admin-business-claims:${key}`, 10, 60_000)) {
    return json(
      {
        message:
          locale === 'zh'
            ? '認領審核操作太頻繁，請稍候再試。'
            : 'Business claim approval actions are happening too quickly. Please wait and try again.',
      },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as {
      claimId?: string;
      decision?: string;
      reviewNote?: string;
      categorySlug?: string;
      city?: string;
      heroImage?: string;
      gallery?: string;
    };

    if (typeof body?.claimId !== 'string' || !body.claimId ||
      !['approve', 'reject'].includes(body.decision ?? '') ||
      typeof body.reviewNote !== 'string' || body.reviewNote.trim().length < 3 || body.reviewNote.length > 240) {
      return json(
        { message: locale === 'zh' ? '請填寫審核依據。' : 'Provide a review decision and supporting evidence.' },
        { status: 400 }
      );
    }

    if (body.decision === 'reject') {
      await rejectBusinessClaim({ claimId: body.claimId, reviewerId: auth.profile.id, reviewNote: body.reviewNote });
      return json({ message: locale === 'zh' ? '已駁回申請。' : 'Request rejected.' });
    }

    const photos = parseBusinessPhotoSet(
      {
        heroImage: body.heroImage,
        galleryText: body.gallery,
      },
      locale
    );

    const result = await approveBusinessClaim({
      claimId: body.claimId,
      actorRole: auth.profile.role,
      actorProfileId: auth.profile.id,
      reviewNote: body.reviewNote,
      categorySlug: body.categorySlug,
      city: body.city,
      heroImage: photos.heroImage,
      gallery: photos.gallery,
    });

    return json({
      message:
        locale === 'zh'
          ? result.createdListing
            ? '認領已核准，商家已上架到目錄並連結到主理人後台。'
            : '認領已核准，商家已發布到目錄並連結到主理人後台。'
          : result.createdListing
            ? 'Claim approved. The business is now live in the directory and connected to the owner dashboard.'
            : 'Claim approved. The listing is now live in the directory and connected to the owner dashboard.',
      businessSlug: result.businessSlug,
    });
  } catch {
    return json(
      {
        message: locale === 'zh'
          ? '無法確認審核結果。請重新載入並確認商家、帳號和申請資料。'
          : 'Could not confirm the decision. Reload and check the listing, account and request details.',
      },
      { status: 409 }
    );
  }
}
