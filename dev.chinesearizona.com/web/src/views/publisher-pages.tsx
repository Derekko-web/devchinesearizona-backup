import { Mail } from 'lucide-react';
import Link from 'next/link';

import { ContactMessageForm } from '@/components/forms/ContactMessageForm';
import { isPublicIntakeOnly, isReadOnlyDirectory } from '@/lib/directory-mode';
import { publicContactEmail } from '@/lib/contact-email';
import { getPublisherPageCopy, type PublisherPageCopy, type PublisherPageSlug } from '@/lib/publisher-pages';
import { withLocale } from '@/lib/routing';
import { buildMetadata } from '@/lib/seo';
import type { SiteProfile } from '@/lib/site-config';
import { getCurrentSiteProfile } from '@/lib/site-config.server';
import type { Locale } from '@/lib/types';

const intakeDescription = {
  zh: '本頁可提交更正建議、隱私問題及一般意見。訊息會儲存在本站，待審核。',
  en: 'Send corrections, privacy questions or general feedback. The directory saves your message for review.',
};

export function intakeContactMetadata(locale: Locale, site: SiteProfile) {
  const page = getPublisherPageCopy('contact', locale, site);
  return buildMetadata({
    title: page.title + ' | ' + site.brandName,
    description: intakeDescription[locale],
    path: '/contact',
    locale,
    site,
  });
}

function intakeCopy(page: PublisherPageCopy, locale: Locale): PublisherPageCopy {
  const zh = locale === 'zh';
  const corrections = {
    heading: zh ? '商家資料修正' : 'Listing corrections',
    body: [zh
      ? '如要更正商家資料，請在商家頁面選擇「回報資料異動」。目前暫停新增與認領商家。'
      : 'To correct a listing, open its page and choose “Report a change”. New listings and ownership claims are paused.'],
  };

  if (page.slug === 'about') return { ...page, sections: [...page.sections.slice(0, -1), corrections] };
  if (page.slug !== 'contact') return page;
  return {
    ...page,
    eyebrow: zh ? '目錄服務' : 'Directory support',
    description: intakeDescription[locale],
    sections: [
      corrections,
      {
        heading: zh ? '送出前請注意' : 'Before you send',
        body: [zh
          ? '請勿填寫密碼、付款資料、證件號碼或醫療資訊。如有急事，請直接聯絡商家。'
          : 'Leave out passwords, payment details, ID numbers and medical information. For urgent questions, contact the business directly.'],
      },
    ],
  };
}

export async function PublisherPageView({
  locale,
  slug,
}: {
  locale: Locale;
  slug: PublisherPageSlug;
}) {
  const site = await getCurrentSiteProfile();
  // The message store is shared across every site on this process.
  const paused = isReadOnlyDirectory();
  const intakeOnly = isPublicIntakeOnly();
  const copy = getPublisherPageCopy(slug, locale, site, paused);
  const page = intakeOnly ? intakeCopy(copy, locale) : copy;
  // Null while the mailbox cannot receive mail (#541).
  const contactEmail = publicContactEmail(site);

  return (
    <div className="min-h-screen bg-[#fbf7f0] text-[#2d211b]">
      <section className="border-b border-[#e1d2c1] bg-[#fffaf3]">
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:px-8 lg:py-18">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-brand-600">
              {page.eyebrow}
            </p>
            <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight text-[#251a15] sm:text-5xl">
              {page.title}
            </h1>
            <p className="mt-5 max-w-3xl text-base leading-8 text-[#6f5d51] sm:text-lg">
              {page.description}
            </p>
            {page.updatedLabel ? (
              <p className="mt-5 text-sm font-medium text-[#6f5d51]">{page.updatedLabel}</p>
            ) : null}
          </div>

        </div>
      </section>

      <section className="mx-auto max-w-5xl px-5 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-5">
          {page.sections.map((section) => (
            <article key={section.heading} className="rounded-[8px] border border-[#e4d6c7] bg-white p-6 shadow-sm">
              <h2 className="text-2xl font-semibold tracking-tight text-[#2b2019]">{section.heading}</h2>
              <div className="mt-4 grid gap-4 text-base leading-8 text-[#5f4f45]">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{renderLinkedText(paragraph)}</p>
                ))}
              </div>
              {section.bullets?.length ? (
                <ul className="mt-5 grid gap-3 text-sm leading-6 text-[#6b5a50]">
                  {section.bullets.map((item) => (
                    <li key={item} className="flex gap-3">
                      <span className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-brand-500" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>

        {slug === 'contact' ? (
          // Keep form availability separate from the approved mailbox (#541).
          <div id="contact-message" className="mt-8 rounded-[8px] border border-[#e4d6c7] bg-[#fffaf3] p-6">
            {paused ? (
              <PausedContactOptions locale={locale} brand={site.brandName} />
            ) : <>
            <h2 className="text-xl font-semibold tracking-tight text-[#2b2019]">
              {locale === 'zh' ? '留言給我們' : 'Send us a message'}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[#6b5a50]">
              {intakeOnly
                ? (locale === 'zh' ? '如有相關的公開頁面，請附上網址並說明問題。' : 'If relevant, include the public page URL and describe the issue.')
                : locale === 'zh'
                ? '請附上頁面網址與具體問題，方便我們快速核對。'
                : 'Include the page URL and the specific issue so we can review it quickly.'}
            </p>
            <div className="mt-5">
              {intakeOnly && (
                <p className="mb-3 text-sm leading-6 text-[#6b5a50]">
                  {locale === 'zh'
                    ? '姓名、聯絡方式和訊息會私下儲存，供工作人員審核。本站不保證回覆。'
                    : 'Your name, contact details and message are saved privately for staff review. A reply is not guaranteed.'}{' '}
                  <Link className="font-semibold text-brand-700 underline underline-offset-4" href={withLocale(locale, '/privacy')}>
                    {locale === 'zh' ? '隱私權政策' : 'Privacy policy'}
                  </Link>
                </p>
              )}
              <ContactMessageForm locale={locale} intakeOnly={intakeOnly} />
            </div>
            </>}
            {contactEmail ? (
              <p className="mt-4 text-sm leading-6 text-[#6b5a50]">
                {paused
                  ? (locale === 'zh' ? '電子郵件 ' : 'Email ')
                  : (locale === 'zh' ? '也可以寄信至 ' : 'You can also email ')}
                <a
                  href={`mailto:${contactEmail}`}
                  className="inline-flex items-center gap-1 font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4"
                >
                  <Mail className="h-4 w-4" aria-hidden="true" />
                  {contactEmail}
                </a>
                {locale === 'zh' ? '。' : '.'}
              </p>
            ) : null}
          </div>
        ) : paused ? (
          <Link
            className="mt-8 inline-flex min-h-11 items-center gap-2 font-semibold text-brand-700 underline underline-offset-4"
            href={withLocale(locale, '/contact')}
          >
            {locale === 'zh' ? '聯絡方式' : 'Contact options'}
          </Link>
        ) : (
          <div className="mt-8 flex flex-col gap-3 rounded-[8px] border border-[#e4d6c7] bg-[#fffaf3] p-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold tracking-tight text-[#2b2019]">
                {locale === 'zh' ? '需要修正或聯絡？' : 'Need a correction or contact?'}
              </h2>
              <p className="mt-2 text-sm leading-6 text-[#6b5a50]">
                {intakeOnly
                  ? (locale === 'zh' ? '如有相關的公開頁面，請附上網址並說明問題。' : 'If relevant, include the public page URL and describe the issue.')
                  : locale === 'zh'
                  ? '請附上頁面網址與具體問題，方便我們快速核對。'
                  : 'Include the page URL and the specific issue so we can review it quickly.'}
              </p>
            </div>
            <Link
              href={withLocale(locale, '/contact')}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-[8px] bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              <Mail className="h-4 w-4" aria-hidden="true" />
              {locale === 'zh' ? '前往聯絡頁' : 'Contact Page'}
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

function PausedContactOptions({ locale, brand }: { locale: Locale; brand: string }) {
  const zh = locale === 'zh';
  // A blank, local note only. Never embed the current URL, query, or account data.
  const checklist = zh
    ? [brand + ' 修正清單', '僅供自己記錄。下載此檔案不會送出請求。', '請勿填寫密碼、證件號碼或醫療資訊。', '', '公開頁面網址', '需修正之處', '公開參考來源']
    : [brand + ' correction checklist', 'Personal notes only. Downloading this file sends no request.', 'Leave out passwords, ID numbers and medical information.', '', 'Public page URL', 'What needs changing', 'Public source'];
  return (
    <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <Link
        href={withLocale(locale, '/business')}
        className="inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700"
      >
        {zh ? '瀏覽商家目錄' : 'Browse businesses'}
      </Link>
      <a
        download={brand.replace(/[^A-Za-z0-9]/g, '') + '-corrections-' + locale + '.txt'}
        href={'data:text/plain;charset=utf-8,' + encodeURIComponent(checklist.join('\r\n') + '\r\n')}
        className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline underline-offset-4"
      >
        {zh ? '下載空白修正清單（文字檔）' : 'Download a blank correction checklist (.txt)'}
      </a>
    </div>
  );
}

function renderLinkedText(value: string) {
  const googlePartnerUrl = 'https://policies.google.com/technologies/partner-sites';
  const index = value.indexOf(googlePartnerUrl);

  if (index === -1) {
    return value;
  }

  return (
    <>
      {value.slice(0, index)}
      <a
        href={googlePartnerUrl}
        className="[overflow-wrap:anywhere] font-semibold text-brand-700 underline decoration-brand-300 underline-offset-4"
        rel="noreferrer"
        target="_blank"
      >
        {googlePartnerUrl}
      </a>
      {value.slice(index + googlePartnerUrl.length)}
    </>
  );
}
