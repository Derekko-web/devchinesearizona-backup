'use client';

import type { ClipboardEvent, ReactNode } from 'react';
import { useMemo, useState } from 'react';
import { Camera, CheckCircle2, ImageIcon, Search, ShieldCheck } from 'lucide-react';

import { AuthActionPrompt } from '@/components/auth/AuthActionPrompt';
import { useAuth } from '@/components/auth/AuthProvider';
import { appendUploadedGalleryUrl, getClipboardImageFile, uploadBusinessImageFile } from '@/lib/business-image-upload-client';
import { getBusinessHeroImageWarning } from '@/lib/business-media';
import type { Business, Locale } from '@/lib/types';

type BusinessClaimFormProps = {
  locale: Locale;
  googleLogin?: boolean;
  emailDelivery?: boolean;
  businesses: Business[];
  initialBusinessName?: string;
  initialBusinessSlug?: string;
  // The listing an owner arrived from (#615): its name in this locale, and its
  // category and city, which are already known, so the form does not ask again.
  claimingListing?: { name: string; place: string };
  // What happens after signing in, shown under the sign-in card.
  signedOutNextSteps?: ReactNode;
};

const humanAnswer = '7';

export function BusinessClaimForm({
  locale,
  businesses,
  googleLogin = true,
  emailDelivery = true,
  initialBusinessName = '',
  initialBusinessSlug,
  claimingListing,
  signedOutNextSteps,
}: BusinessClaimFormProps) {
  const { user } = useAuth();
  const [businessName, setBusinessName] = useState(initialBusinessName);
  const [heroImage, setHeroImage] = useState('');
  const [galleryText, setGalleryText] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'success' | 'error'>('error');
  const [uploadStatus, setUploadStatus] = useState<string | null>(null);
  const [uploadingField, setUploadingField] = useState<'hero' | 'gallery' | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Once a request is received the button stays off, so a second tap does not
  // file the same claim twice (#615).
  const [isSent, setIsSent] = useState(false);
  const fullName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name
      : '';
  const heroImageWarning = getBusinessHeroImageWarning(heroImage, locale);

  const matches = useMemo(() => {
    if (!businessName.trim()) {
      return [];
    }

    const term = businessName.toLowerCase();
    return businesses.filter((business) =>
      `${business.name.en} ${business.name['zh'] ?? ''}`.toLowerCase().includes(term)
    );
  }, [businessName, businesses]);

  async function handleClipboardUpload(target: 'hero' | 'gallery', file: File) {
    setUploadingField(target);
    setUploadStatus(locale === 'zh' ? '正在上傳圖片...' : 'Uploading image...');

    try {
      const result = await uploadBusinessImageFile({
        file,
        locale,
        target,
      });

      if (target === 'hero') {
        setHeroImage(result.url);
      } else {
        setGalleryText((current) => appendUploadedGalleryUrl(current, result.url));
      }

      setUploadStatus(
        result.message ??
          (locale === 'zh' ? '圖片已上傳。' : 'Image uploaded.')
      );
    } catch (error) {
      setUploadStatus(
        error instanceof Error
          ? error.message
          : locale === 'zh'
            ? '目前無法上傳這張圖片。'
            : 'Unable to upload this image right now.'
      );
    } finally {
      setUploadingField(null);
    }
  }

  function handleHeroPaste(event: ClipboardEvent<HTMLInputElement>) {
    const file = getClipboardImageFile(event.clipboardData?.items);
    if (!file) {
      return;
    }

    event.preventDefault();
    void handleClipboardUpload('hero', file);
  }

  function handleGalleryPaste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const file = getClipboardImageFile(event.clipboardData?.items);
    if (!file) {
      return;
    }

    event.preventDefault();
    void handleClipboardUpload('gallery', file);
  }

  async function handleSubmit(formData: FormData) {
    if (!user) {
      setStatusTone('error');
      setStatus(locale === 'zh' ? '請先登入，再提交這個商家申請。' : 'Please log in before submitting this business request.');
      return;
    }

    const verification = String(formData.get('humanCheck') ?? '').trim();
    if (verification !== humanAnswer) {
      setStatusTone('error');
      setStatus(locale === 'zh' ? '驗證答案不正確，請再試一次。' : 'Human verification failed. Please try again.');
      return;
    }

    setIsSubmitting(true);
    setStatus(null);

    const payload = Object.fromEntries(formData.entries());

    try {
      const response = await fetch('/api/business-claims', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-locale': locale,
        },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as { message: string; autoApproved?: boolean; dashboardHref?: string };
      setStatusTone(response.ok ? 'success' : 'error');
      setStatus(data.message);

      // Approved instantly (#537): go straight to the dashboard's next steps.
      if (response.ok && data.autoApproved && data.dashboardHref?.startsWith('/') && !data.dashboardHref.startsWith('//')) {
        window.location.assign(data.dashboardHref);
        return;
      }
      setIsSent(response.ok);
    } catch {
      setStatusTone('error');
      setStatus(locale === 'zh' ? '無法確認收到申請，請稍後再試。' : 'We could not confirm your request. Please try again later.');
    } finally {
      setIsSubmitting(false);
    }
  }

  // Arriving from "Claim this listing free" on a listing page (#543): name the
  // business so the owner knows they are in the right place.
  const claimingName = initialBusinessSlug ? (claimingListing?.name ?? initialBusinessName).trim() : '';
  // From a listing the page has no other heading, so the name is the page's h1.
  const Heading = claimingName ? 'h1' : 'h2';

  if (!user) {
    const prompt = (
      <AuthActionPrompt
        locale={locale}
        title={
          claimingName
            ? locale === 'zh'
              ? `登入以認領「${claimingName}」`
              : `Sign in to claim ${claimingName}`
            : locale === 'zh'
              ? '登入以認領或新增商家'
              : 'Log in to claim or add a business'
        }
        description={
          !googleLogin
            ? locale === 'zh'
              ? '認領免費。請使用主理人的帳號登入，完成後會回到申請表。'
              : 'Claiming is free. Sign in with your owner account to return to this form.'
            : claimingName
            ? locale === 'zh'
              ? '認領免費。可以用 Google 或 Email 登入，登入後會直接帶你回到這個認領表單。'
              : 'Claiming is free. Sign in with Google or your email, and we bring you straight back to this claim form.'
            : locale === 'zh'
              ? '商家目錄本身對所有訪客開放，但認領、新增、後續編輯與商家後台需要綁定到一個商家主理人帳號。登入後會帶你回到這個流程。'
              : 'Directory browsing stays open to everyone, but claims, new listings, future edits, and dashboard access are tied to an owner account. After login, we will bring you right back to this flow.'
        }
        ctaLabel={googleLogin || emailDelivery
          ? (locale === 'zh' ? '登入或註冊' : 'Log in or sign up')
          : (locale === 'zh' ? '登入' : 'Sign in')}
        titleAs={Heading}
      />
    );

    return signedOutNextSteps ? (
      <div className="grid gap-5">
        {prompt}
        {signedOutNextSteps}
      </div>
    ) : (
      prompt
    );
  }

  const fieldClass =
    'w-full rounded-md border border-[#d7cabe] bg-[#fffdf8] px-4 py-3 text-sm font-medium text-[#33251d] outline-none transition-colors placeholder:text-[#9d8a7b] focus:border-[#bd2730] focus:ring-2 focus:ring-[#bd2730]/15';
  const labelClass = 'mb-2 block text-sm font-semibold text-[#3d342e]';

  return (
    <section className="homepage-rise border-y border-[#d9cbbd] bg-[#fbf7f0]" aria-labelledby="business-claim-form-title">
      <div className="grid gap-5 border-b border-[#ded2c5] px-4 py-6 sm:px-6 lg:grid-cols-[1fr_auto] lg:items-start">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-semibold tracking-[0.16em] text-[#8b8176]">
            <Search className="h-4 w-4 text-[#bd2730]" aria-hidden="true" />
            {claimingName
              ? locale === 'zh'
                ? '認領商家'
                : 'CLAIM YOUR LISTING'
              : locale === 'zh'
                ? '先查重複，再送出申請'
                : 'SEARCH FIRST, THEN SUBMIT'}
          </p>
          <Heading id="business-claim-form-title" className="mt-2 text-3xl font-semibold leading-tight tracking-tight text-[#2c2722] [font-family:var(--font-display)]">
            {claimingName
              ? locale === 'zh'
                ? `認領「${claimingName}」`
                : `Claim ${claimingName}`
              : locale === 'zh'
                ? '商家申請與重複檢查'
                : 'Business request intake'}
          </Heading>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[#6d6258]">
            {claimingName
              ? locale === 'zh'
                ? '確認下方資料，填寫簡單的驗證題後送出認領。'
                : 'Check the details below, answer the quick check, and send your claim.'
              : locale === 'zh'
                ? '先搜尋是否已存在相似商家。若已有資料，可直接送出認領；若沒有，送出新商家申請後，我們會在核准後直接上架到目錄。'
                : 'Search first for an existing listing. If we already have the business, submit a claim. If not, send a new business request and we will publish it to the directory once approved.'}
          </p>
        </div>

        <div className="flex max-w-sm items-start gap-3 border-l border-[#d7cabe] pl-4 text-sm leading-6 text-[#6d6258] lg:justify-self-end">
          <ShieldCheck className="mt-0.5 h-5 w-5 flex-shrink-0 text-[#bd2730]" aria-hidden="true" />
          <p>
            {locale === 'zh'
              ? `這筆申請將綁定到 ${user.email ?? '你的帳號'}，方便認領審核與後台開通。`
              : `This request will be tied to ${user.email ?? 'your account'} for review, claim tracking, and owner tools.`}
          </p>
        </div>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!isSubmitting && !isSent) void handleSubmit(new FormData(event.currentTarget));
        }}
        className="space-y-6 px-4 py-6 sm:px-6"
      >
        {claimingListing && initialBusinessSlug ? (
          <div>
            <p className={labelClass}>{locale === 'zh' ? '要認領的商家' : 'Listing you are claiming'}</p>
            <p className="rounded-md border border-[#d7cabe] bg-[#f0e6da] px-4 py-3 text-sm text-[#33251d]">
              <span className="font-semibold">{claimingListing.name}</span>
              {claimingListing.place ? <span className="text-[#6d6258]"> · {claimingListing.place}</span> : null}
            </p>
            <input type="hidden" name="businessName" value={businessName} />
            <input type="hidden" name="businessSlug" value={initialBusinessSlug} />
            <a
              href={locale === 'zh' ? '/zh/add-business' : '/add-business'}
              className="mt-2 inline-block text-xs font-semibold text-[#8f1c22] underline underline-offset-4"
            >
              {locale === 'zh' ? '不是這家？搜尋或新增其他商家' : 'Not this one? Search for or add another business'}
            </a>
          </div>
        ) : (
          <>
          <div>
            <label htmlFor="businessName" className={labelClass}>
              {locale === 'zh' ? '商家名稱' : 'Business name'}
            </label>
            <input
              id="businessName"
              name="businessName"
              value={businessName}
              onChange={(event) => setBusinessName(event.target.value)}
              placeholder={locale === 'zh' ? '例如：Elite AZ Realty Team' : 'e.g. Elite AZ Realty Team'}
              className={fieldClass}
              required
            />
          </div>

          {matches.length > 0 ? (
            <div className="border-l-4 border-[#bd2730] bg-[#f7f1e8] px-4 py-3">
              <p className="flex items-center gap-2 text-sm font-semibold text-[#8f1c22]">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                {locale === 'zh' ? '找到可能重複的商家：' : 'Possible duplicate listings:'}
              </p>
              <ul className="mt-3 grid gap-2 text-sm text-[#5f554c]">
                {matches.slice(0, 3).map((business) => (
                  <li key={business.id}>
                    <label className="flex items-center gap-3 rounded-md border border-[#d7cabe] bg-[#fffdf8] px-3 py-2.5 transition-colors hover:border-[#bd2730]/45">
                      <input
                        type="radio"
                        name="businessSlug"
                        value={business.slug}
                        defaultChecked={business.slug === initialBusinessSlug}
                        className="accent-[#bd2730]"
                      />
                      <span>
                        {business.name[locale] ?? business.name.en} · {business.city}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <input type="hidden" name="businessSlug" value={initialBusinessSlug ?? ''} />
          )}
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="claimantName" className={labelClass}>
              {locale === 'zh' ? '聯絡人姓名' : 'Your name'}
            </label>
            <input
              id="claimantName"
              name="claimantName"
              defaultValue={fullName}
              className={fieldClass}
              required
            />
          </div>
          <div>
            <label htmlFor="email" className={labelClass}>
              {locale === 'zh' ? '聯絡 Email' : 'Contact email'}
            </label>
            <input
              id="email"
              name="email"
              type="email"
              defaultValue={user.email ?? ''}
              readOnly={Boolean(user.email)}
              className={`${fieldClass} read-only:bg-[#f0e6da]`}
              required
            />
          </div>
          {claimingListing ? null : (
            <>
              <div>
                <label htmlFor="category" className={labelClass}>
                  {locale === 'zh' ? '分類' : 'Category'}
                </label>
                <input
                  id="category"
                  name="category"
                  className={fieldClass}
                  placeholder={locale === 'zh' ? '例如：房地產' : 'e.g. Real Estate'}
                />
              </div>
              <div>
                <label htmlFor="city" className={labelClass}>
                  {locale === 'zh' ? '城市' : 'City'}
                </label>
                <input
                  id="city"
                  name="city"
                  className={fieldClass}
                  placeholder="Chandler"
                />
              </div>
            </>
          )}
        </div>

        <div>
          <label htmlFor="details" className={labelClass}>
            {locale === 'zh' ? '審核備註（不公開）' : 'Private notes for the reviewer'}
          </label>
          <textarea
            id="details"
            name="details"
            rows={4}
            className={fieldClass}
            placeholder={
              locale === 'zh'
                ? '可以補充網址、服務內容、認領背景或雙語服務資訊。'
                : 'Share website, services offered, claim context, or bilingual support details.'
            }
          />
        </div>

        <div className="border-t border-[#ded2c5] pt-6">
          <div className="mb-4 flex items-start gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-md bg-[#e7ded2] text-[#bd2730]">
              <Camera className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-[#3d342e]">
                {locale === 'zh' ? '照片與封面圖' : 'Photos and cover image'}
              </p>
              <p className="mt-1 text-xs leading-5 text-[#6d6258]">
                {locale === 'zh'
                  ? '可貼上照片網址，也可直接把圖片貼到封面或圖集欄位。若封面留白，系統會自動把第一張圖集照片當成封面。'
                  : 'Paste image URLs, or paste images directly into the cover or gallery fields. If the cover is blank, the first gallery photo becomes the cover.'}
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="heroImage" className={labelClass}>
                {locale === 'zh' ? '封面照片網址' : 'Cover photo URL'}
              </label>
              <input
                id="heroImage"
                name="heroImage"
                type="url"
                value={heroImage}
                onChange={(event) => setHeroImage(event.target.value)}
                onPaste={handleHeroPaste}
                className={fieldClass}
                placeholder="https://example.com/storefront.jpg"
              />
              <p className="mt-2 text-xs leading-5 text-[#6d6258]">
                {locale === 'zh'
                  ? '封面最好用橫向、較高解析度的照片，也可以直接把圖片貼到這個欄位。'
                  : 'Cover photos work best with wide, higher-resolution images, and you can also paste an image directly into this field.'}
              </p>
              {heroImageWarning ? (
                <p className="mt-2 rounded-md border border-[#d99633]/35 bg-[#fff8e8] px-3 py-2 text-xs leading-5 text-[#8b5b19]">
                  {heroImageWarning}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="gallery" className={labelClass}>
                {locale === 'zh' ? '其他照片網址' : 'Additional photo URLs'}
              </label>
              <textarea
                id="gallery"
                name="gallery"
                value={galleryText}
                onChange={(event) => setGalleryText(event.target.value)}
                onPaste={handleGalleryPaste}
                rows={4}
                className={fieldClass}
                placeholder={
                  locale === 'zh'
                    ? '每行一個網址，例如室內、菜單、團隊或服務照片。'
                    : 'One URL per line for interior, menu, team, or service photos.'
                }
              />
            </div>
          </div>
        </div>

        {uploadStatus ? (
          <p className="flex items-center gap-2 text-sm font-semibold text-[#bd2730]" aria-live="polite">
            <ImageIcon className="h-4 w-4" aria-hidden="true" />
            {uploadStatus}
          </p>
        ) : null}

        <div>
          <label htmlFor="humanCheck" className={labelClass}>
            {locale === 'zh' ? '人類驗證：3 + 4 = ?' : 'Human check: 3 + 4 = ?'}
          </label>
          <input
            id="humanCheck"
            name="humanCheck"
            className={fieldClass}
            required
          />
        </div>

        <div className="grid gap-4 border-t border-[#ded2c5] pt-6 md:grid-cols-[1fr_auto] md:items-center">
          <p className="flex items-start gap-2 text-xs leading-5 text-[#6d6258]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#bd2730]" aria-hidden="true" />
            <span>
              {/* What really happens (#584): instant approval when the Google email
                  equals the listing's email (#537), otherwise a manual review. */}
              {!googleLogin
                ? (locale === 'zh'
                    ? '我們會人工審核申請，通常在一個工作天內完成。'
                    : 'We review requests by hand, usually within one business day.')
                : locale === 'zh'
                ? `若商家符合資格，且你登入的 Google Email 與這家商家登記的專用 Email 相同，認領會立即核准。${claimingName ? '其他認領' : '其他認領與新增申請'}由我們人工審核，通常在一個工作天內完成。`
                : `For eligible listings with a unique business email, if you signed in with Google and your Google email matches the email on the listing, your claim is approved right away. ${claimingName ? 'Other claims are' : 'Other claims and new listings are'} reviewed by hand, usually within one business day.`}
            </span>
          </p>

          <button
            type="submit"
            disabled={isSubmitting || isSent || uploadingField !== null}
            className="inline-flex min-h-12 items-center justify-center rounded-md bg-[#bd2730] px-5 py-3 text-sm font-semibold text-white shadow-[0_12px_24px_rgba(189,39,48,0.22)] transition-colors hover:bg-[#a91f27] disabled:cursor-not-allowed disabled:opacity-70"
          >
            {isSubmitting
              ? locale === 'zh'
                ? '送出中...'
                : 'Submitting...'
              : isSent
                ? locale === 'zh'
                  ? '已送出'
                  : 'Sent'
                : uploadingField
                  ? locale === 'zh'
                    ? '圖片上傳中...'
                    : 'Uploading image...'
                  : claimingName
                    ? locale === 'zh'
                      ? '送出認領'
                      : 'Send claim'
                    : locale === 'zh'
                      ? '送出認領／新增申請'
                      : 'Submit claim / new listing'}
          </button>
        </div>

        {status && statusTone === 'success' ? (
          <div
            className="border-l-4 border-emerald-600 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800"
            aria-live="polite"
            data-testid="claim-submitted"
          >
            <p>{status}</p>
            <a
              href={`/${locale}/dashboard`}
              className="mt-2 inline-block font-semibold text-emerald-900 underline underline-offset-4"
            >
              {locale === 'zh' ? '前往商家後台查看進度' : 'See it in your dashboard'}
            </a>
          </div>
        ) : null}
        {status && statusTone === 'error' ? (
          <p className="border-l-4 border-[#bd2730] bg-[#f7f1e8] px-4 py-3 text-sm font-semibold text-[#8f1c22]" aria-live="polite">
            {status}
          </p>
        ) : null}
      </form>
    </section>
  );
}
