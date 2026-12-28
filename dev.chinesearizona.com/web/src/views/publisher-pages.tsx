import { CampaignPage, campaignCopy } from './campaign-page';
import styles from './reader-extras.module.css';
import { ArrowLeft, Mail } from 'lucide-react';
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

const suggestionCopy = {
  en: {
    title: 'Suggest a business',
    description: 'Know an Arizona business missing from the directory? Send its public details to our editors for review.',
    note: 'Staff check each suggestion before publishing. Your reply details stay private. Sending this form does not create a listing or grant ownership.',
    reminder: 'Leave out personal documents and payment details. We cannot guarantee publication.',
  },
  zh: {
    title: '推薦商家',
    description: '找不到你熟悉的亞利桑那州商家嗎？歡迎提供商家的公開資料，供編輯查核。',
    note: '編輯會先查核商家資料，再決定是否刊登。你的私人聯絡資料不會公開。送出表單不會自動刊登或認領商家。',
    reminder: '請勿提供個人證件或付款資料。本站不保證刊登。',
  },
};

export function intakeContactMetadata(locale: Locale, site: SiteProfile, topic?: string | string[]) {
  if (site.key === 'arizona' && topic === 'campaign') {
    const { title, description } = campaignCopy[locale];
    return buildMetadata({ title: title + ' | ' + site.brandName, description, path: '/contact?topic=campaign', locale, site });
  }
  if (site.key === 'arizona' && topic === 'listing') {
    const { title, description } = suggestionCopy[locale];
    return buildMetadata({ title: title + ' | ' + site.brandName, description, path: '/contact?topic=listing', locale, site, noIndex: true });
  }
  const paused = site.key !== 'arizona';
  const page = getPublisherPageCopy('contact', locale, site, paused);
  return buildMetadata({
    title: page.title + ' | ' + site.brandName,
    description: paused ? page.description : intakeDescription[locale],
    path: '/contact',
    locale,
    site,
  });
}

function SuggestionView({ locale }: { locale: Locale }) {
  const zh = locale === 'zh';
  const copy = suggestionCopy[locale];
  const linkStyle = 'font-semibold text-brand-700 underline underline-offset-4';
  return (
    <section className={styles.suggestion}>
      <div className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:px-8 lg:py-12">
        <Link href={withLocale(locale, '/business')} className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-brand-700 hover:underline">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {zh ? '返回商家目錄' : 'Back to the directory'}
        </Link>
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-14">
          <div>
            <h1 className="text-[2.5rem] font-bold leading-[1.05] tracking-tight text-[#2c2019] [font-family:var(--font-display)] sm:text-5xl">{copy.title}</h1>
            <p className="mt-4 text-base leading-7 text-[#584238]">{copy.description}</p>
            <div className="mt-5 space-y-3 border-t border-[#ded0bf] pt-5 text-sm leading-6 text-[#624f42]">
              <p>{copy.note}</p>
              <p>{copy.reminder}{' '}<Link className={linkStyle} href={withLocale(locale, '/privacy')}>{zh ? '隱私權政策' : 'Privacy policy'}</Link></p>
              <p>{zh ? '已有商家頁面嗎？請到該頁選擇「回報資料異動」。' : 'Already listed? Choose “Report a change” on the business page.'}</p>
              <Link className={linkStyle} href={withLocale(locale, '/contact')}>{zh ? '其他問題請聯絡本站' : 'Contact us about something else'}</Link>
            </div>
          </div>
          <div className="min-w-0">
            <ContactMessageForm locale={locale} intakeOnly suggestListing />
          </div>
        </div>
      </div>
    </section>
  );
}

function intakeCopy(page: PublisherPageCopy, locale: Locale): PublisherPageCopy {
  const zh = locale === 'zh';
  const corrections = {
    heading: zh ? '商家資料修正' : 'Listing corrections',
    body: [zh
      ? '如要更正商家資料，請在商家頁面選擇「回報資料異動」。目前暫停自行刊登與認領商家。'
      : 'To correct a listing, open its page and choose “Report a change”. Self-service listings and ownership claims are paused.'],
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
  topic,
}: {
  locale: Locale;
  slug: PublisherPageSlug;
  topic?: string | string[];
}) {
  const site = await getCurrentSiteProfile();
  const intakeOnly = isPublicIntakeOnly();
  const arizonaIntake = intakeOnly && site.key === 'arizona';
  // The public intake API accepts only the configured Arizona origin.
  const paused = isReadOnlyDirectory() || (slug === 'contact' && intakeOnly && !arizonaIntake);
  if (arizonaIntake && slug === 'contact' && topic === 'campaign') return <CampaignPage locale={locale} />;
  if (arizonaIntake && slug === 'contact' && topic === 'listing') return <SuggestionView locale={locale} />;
  const copy = getPublisherPageCopy(slug, locale, site, paused);
  const page = intakeOnly && !paused ? intakeCopy(copy, locale) : copy;
  // Null while the mailbox cannot receive mail (#541).
  const contactEmail = publicContactEmail(site);

  return (
    <div className={`${styles.publisher} min-h-screen bg-[#fbf7f0] text-[#2d211b]`}>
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
            {arizonaIntake && (slug === 'contact' || slug === 'about') && (
              <div className="mt-4 flex flex-wrap gap-x-6 gap-y-3 font-semibold text-brand-700 underline underline-offset-4">
                <Link href={withLocale(locale, '/contact?topic=listing')}>
                  {locale === 'zh' ? '推薦尚未收錄的商家' : 'Suggest a missing business'}
                </Link>
                <Link href={withLocale(locale, '/contact?topic=campaign')}>
                  {locale === 'zh' ? '商家雙語文案與免費回本試算' : 'Bilingual campaigns and free break-even check'}
                </Link>
              </div>
            )}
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
                    ? '姓名、聯絡方式和訊息會私下儲存，供工作人員審核。'
                    : 'Your name, contact details and message are saved privately for staff review.'}{' '}
                  <Link className="font-semibold text-brand-700 underline underline-offset-4" href={withLocale(locale, '/privacy')}>
                    {locale === 'zh' ? '隱私權政策' : 'Privacy policy'}
                  </Link>
                </p>
              )}
              <ContactMessageForm locale={locale} intakeOnly={arizonaIntake} />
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
