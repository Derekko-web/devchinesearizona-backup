import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { BusinessCorrectionForm } from '@/components/forms/BusinessCorrectionForm';
import { BusinessInquiryForm } from '@/components/forms/BusinessInquiryForm';
import { getPublisherPageCopy, publisherPageSlugs } from '@/lib/publisher-pages';
import { siteProfiles, type SiteProfile } from '@/lib/site-config';
import { publisherPageMetadata } from '@/lib/page-metadata/home';
import { intakeContactMetadata, PublisherPageView } from '@/views/publisher-pages';
import Unsubscribe from '@/app/newsletter/unsubscribe/page';
import ChineseUnsubscribe from '@/app/[locale]/newsletter/unsubscribe/page';

const site = vi.hoisted(() => vi.fn<() => SiteProfile>());
vi.mock('@/lib/site-config.server', () => ({ getCurrentSiteProfile: async () => site() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('not found'); } }));

const token = 'd'.repeat(64);
beforeEach(() => {
  site.mockReturnValue(siteProfiles.arizona);
  vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
});
afterEach(() => vi.unstubAllEnvs());

describe('read-only publisher pages', () => {
  it.each(['en', 'zh'] as const)('keeps the %s copy, links and metadata consistent', async (locale) => {
    for (const slug of publisherPageSlugs) {
      const html = renderToStaticMarkup(await PublisherPageView({ slug, locale }));
      expect(html).not.toMatch(/<form|mailto:|Add Business|新增商家|message form|留言表單|form on our contact page|unsubscribe at any time|隨時取消訂閱|send correction requests|from the listing page/i);
      expect(html).not.toContain(siteProfiles.arizona.publisher.contactEmail);
      if (slug === 'contact') {
        expect(html).toContain(locale === 'en' ? 'Messages are paused' : '目前暫停接收留言');
        expect(html).toContain('download="ChineseArizona-');
        expect(html).toContain(locale === 'en' ? 'href="/business"' : 'href="/zh/business"');
        expect(html).toContain(publisherPageMetadata(locale, slug, siteProfiles.arizona, true).description);
      } else {
        expect(html).toContain(locale === 'en' ? 'Contact options' : '聯絡方式');
      }
    }
  });

  it('shows an approved mailbox while the forms are paused', async () => {
    const siteWithMail = { ...siteProfiles.arizona, publisher: { ...siteProfiles.arizona.publisher, contactEmailReceivesMail: true } };
    site.mockReturnValue(siteWithMail);
    const html = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale: 'en' }));
    expect(html).toContain('mailto:' + siteWithMail.publisher.contactEmail);
    expect(html).not.toMatch(/<form|message form|Add Business/);
    expect(getPublisherPageCopy('privacy', 'zh', siteWithMail, true).sections.at(-1)?.body[0]).toContain(siteWithMail.publisher.contactEmail);
  });

  it('also pauses the shared inbox and subscriptions for another city on the same read-only process', async () => {
    site.mockReturnValue(siteProfiles.austin);
    const html = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale: 'en' }));
    expect(html).toContain('Messages are paused');
    expect(html).not.toMatch(/<form|ChineseArizona/);
    expect(renderToStaticMarkup(await Unsubscribe({ searchParams: Promise.resolve({ token }) }))).not.toContain('<form');
  });

  it.each(['database', 'local'])('preserves the working %s form', async (mode) => {
    vi.stubEnv('DIRECTORY_SOURCE', mode);
    if (mode === 'database') site.mockReturnValue(siteProfiles.austin);
    const html = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale: 'en' }));
    expect(html).toContain('id="contact-message-form"');
    expect(html).toContain('use the message form');
    expect(html).not.toContain('Gmail');
    expect(html).not.toContain('Messages are paused');
  });
});

describe('local public intake pages', () => {
  beforeEach(() => {
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '1');
  });

  it.each(['en', 'zh'] as const)('keeps the %s suggestion separate from contact and ownership requests', async (locale) => {
    const zh = locale === 'zh';
    const prefix = zh ? '/zh' : '';
    const props = { slug: 'contact', locale } as const;
    const initial = renderToStaticMarkup(await PublisherPageView(props));
    expect(initial).toContain('href="' + prefix + '/contact?topic=listing"');
    expect(initial).not.toContain('name="businessName"');
    const html = renderToStaticMarkup(await PublisherPageView({ ...props, topic: 'listing' }));
    expect(html).toContain(zh ? '推薦商家' : 'Suggest a business');
    expect(html).toContain(zh ? '你的私人聯絡資料不會公開' : 'Your reply details stay private');
    for (const page of [initial, html]) {
      expect(page).toContain(zh ? '也可以留下電話號碼' : 'or leave a phone number');
      expect(page).toContain('aria-describedby="contact-reach-help"');
    }
    expect(html).toContain('href="' + prefix + '/contact"');
    expect(html).toContain('href="' + prefix + '/privacy"');
    expect(html).not.toMatch(/href="[^"]*(add-business|advertise|claim|auth)|<main/);
    expect(html.match(/<form\b/g)).toHaveLength(1);
    for (const name of ['businessName', 'businessCity', 'businessSource', 'name', 'contact', 'message']) {
      expect(html).toContain('name="' + name + '"');
    }
    const meta = intakeContactMetadata(locale, siteProfiles.arizona, 'listing');
    expect(meta.robots).toMatchObject({ index: false });
    expect(meta.alternates?.canonical).toBe('https://chinesearizona.com' + prefix + '/contact?topic=listing');
    expect(renderToStaticMarkup(await PublisherPageView({ ...props, topic: ['listing', 'listing'] }))).toBe(initial);
    expect(renderToStaticMarkup(await PublisherPageView({ ...props, topic: 'ignore-me' }))).toBe(initial);
  });

  it.each(['en', 'zh'] as const)('shows the private Gmail disclosure before each %s intake submit button', async (locale) => {
    const zh = locale === 'zh';
    const contact = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale }));
    const suggestion = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', topic: 'listing', locale }));
    const inquiry = renderToStaticMarkup(
      <BusinessInquiryForm businessSlug="sample" businessName="Sample" locale={locale} privacyHref="/privacy" intakeOnly />
    );
    const correction = renderToStaticMarkup(<BusinessCorrectionForm slug="sample" locale={locale} intakeOnly />);
    for (const page of [contact, suggestion, inquiry, correction]) {
      const form = page.match(/<form\b[\s\S]*?<button\b[^>]*type="submit"/)?.[0] ?? '';
      expect(form).toContain(zh ? '透過 Google 轉寄至本站負責人的私人 Gmail 信箱' : 'through Google to the directory owner’s private Gmail inbox');
      expect(form).toContain(zh ? '你不會收到自動確認信' : 'You will not receive an automatic confirmation email');
      expect(form).toContain(zh ? '本站不保證回覆' : 'A reply is not guaranteed');
      if (page === correction) {
        expect(form).toContain(zh ? '完整說明及所附來源連結' : 'full note and any source link');
        expect(form).toContain(zh ? '請勿填寫私人聯絡資料' : 'Leave out personal contact details');
      } else {
        expect(form).toContain(zh ? '聯絡方式、完整留言' : 'contact details, full message');
        expect(form).toContain(zh ? '直接回覆' : 'direct replies');
      }
    }
    expect(inquiry).toContain(zh ? '該商家經核准的業主' : 'approved owner of this listing');
  });

  it.each(['austin', 'los-angeles', 'sf-bay'] as const)('keeps the Arizona inbox off %s contact pages', async (key) => {
    const profile = siteProfiles[key];
    site.mockReturnValue(profile);
    for (const locale of ['en', 'zh'] as const) {
      for (const topic of [undefined, 'listing']) {
        const html = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale, topic }));
        expect(html).toContain(locale === 'zh' ? '目前暫停接收留言' : 'Messages are paused');
        expect(html).toContain(intakeContactMetadata(locale, profile, topic).description);
        expect(html).not.toMatch(/<form|Gmail|contact-reach-help|topic=listing/);
      }
    }
  });

  it('keeps the suggestion form out of snapshots, regular sites, unrelated pages and other cities', async () => {
    const view = async () => renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale: 'en', topic: 'listing' }));
    const unrelated = renderToStaticMarkup(await PublisherPageView({ slug: 'terms', locale: 'zh', topic: 'listing' }));
    expect(unrelated).not.toContain('name="businessName"');
    site.mockReturnValue(siteProfiles.austin);
    expect(await view()).not.toMatch(/topic=listing|name="businessName"/);
    site.mockReturnValue(siteProfiles.arizona);
    vi.stubEnv('DIRECTORY_SOURCE', 'snapshot');
    expect(await view()).not.toMatch(/<form|topic=listing/);
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '');
    expect(await view()).not.toMatch(/topic=listing|name="businessName"/);
  });

  it.each(['en', 'zh'] as const)('explains the active forms and paused services in %s', async (locale) => {
    const zh = locale === 'zh';
    const privacy = renderToStaticMarkup(await PublisherPageView({ slug: 'privacy', locale }));
    expect(privacy).toContain(publisherPageMetadata(locale, 'privacy', siteProfiles.arizona).description);
    expect(privacy).toContain(zh ? '供工作人員審核' : 'privately for staff review');
    expect(privacy).toContain(zh ? '你不會收到自動確認信' : 'We do not send you an automatic confirmation email');
    expect(privacy).toContain(zh ? '透過 Google 轉寄至本站負責人的私人 Gmail 信箱' : 'through Google to the directory owner’s private Gmail inbox');
    expect(privacy).toContain(zh ? '廣告問題、商家推薦、商家詢問及資料異動回報' : 'advertising questions, business suggestions, listing inquiries and corrections');
    expect(privacy).toContain(zh ? '完整留言或說明、商家資料及你提供的連結' : 'full message or note, listing details and any links you provide');
    expect(privacy).not.toMatch(/contains no form data|不含任何表單資料/);
    expect(privacy).toContain(zh ? '經核准的業主可能會看到' : 'approved owner of that listing may see');
    expect(privacy).toContain(zh ? '暫停統計搜尋、點擊與留言次數' : 'search, tap and message counters');
    expect(privacy).toContain(zh ? '暫停訂閱電子報及使用取消訂閱連結' : 'unsubscribe links are paused');
    expect(privacy).not.toMatch(/unsubscribe at any time|隨時取消訂閱|counts searches|來源和活動標籤 30 分鐘|<main/);
    expect(privacy).toContain(zh ? 'href="/zh/contact"' : 'href="/contact"');
    expect(privacy).not.toContain(siteProfiles.arizona.publisher.contactEmail);
  });

  it.each(['en', 'zh'] as const)('keeps the %s message field labelled and linked to the policy', async (locale) => {
    const html = renderToStaticMarkup(await PublisherPageView({ slug: 'contact', locale }));
    expect(html).not.toContain('<main');
    expect(html.match(/id="contact-message"/g)).toHaveLength(1);
    expect(html.match(/id="contact-message-body"/g)).toHaveLength(1);
    expect(html).toContain('<label for="contact-message-body"');
    expect(html).toContain('<textarea id="contact-message-body"');
    expect(html).toContain(locale === 'zh' ? 'href="/zh/privacy"' : 'href="/privacy"');
    expect(html).toContain(locale === 'zh' ? '本站不保證回覆' : 'A reply is not guaranteed');
  });
});

describe('newsletter links', () => {
  it.each([{}, { token }, { status: 'done' }, { status: 'invalid' }, { status: 'error' }])('never offers an unavailable action or claims success in read-only mode %#', async (query) => {
    const props = { searchParams: Promise.resolve(query) };
    for (const page of [await Unsubscribe(props), await ChineseUnsubscribe({ ...props, params: Promise.resolve({ locale: 'zh' }) })]) {
      const html = renderToStaticMarkup(page);
      expect(html).toContain('Subscription changes are paused');
      expect(html).toContain('暫停變更訂閱');
      expect(html).not.toMatch(/<form|已取消訂閱|unsubscribed|few minutes/);
      expect(html).not.toContain(token);
    }
  });

  it.each(['local', 'database'])('keeps the confirmation step on writable sites (%s)', async (mode) => {
    vi.stubEnv('DIRECTORY_SOURCE', mode);
    if (mode === 'database') site.mockReturnValue(siteProfiles.austin);
    const html = renderToStaticMarkup(await ChineseUnsubscribe({ searchParams: Promise.resolve({ token }), params: Promise.resolve({ locale: 'zh' }) }));
    expect(html).toContain('action="/api/newsletter/unsubscribe"');
    expect(html).toContain('value="' + token + '"');
    expect(html).not.toMatch(/已取消訂閱|unsubscribed/);
  });

  it('rejects unsupported language paths', async () => {
    await expect(ChineseUnsubscribe({ searchParams: Promise.resolve({ token }), params: Promise.resolve({ locale: 'de' }) })).rejects.toThrow('not found');
  });
});
