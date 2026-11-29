import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { siteProfiles, type SiteProfile } from '@/lib/site-config';

// The contact address bounces until its mailbox has MX records (#541). While
// `publisher.contactEmailReceivesMail` is false, no page prints or links it;
// /contact offers a message form that saves to the database instead.

const currentSite = vi.fn<() => SiteProfile>(() => siteProfiles.arizona);

vi.mock('@/lib/site-config.server', () => ({ getCurrentSiteProfile: async () => currentSite() }));

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function withWorkingMailbox(site: SiteProfile): SiteProfile {
  return { ...site, publisher: { ...site.publisher, contactEmailReceivesMail: true } };
}

async function render(slug: 'contact' | 'privacy', locale: 'en' | 'zh', site: SiteProfile) {
  currentSite.mockReturnValue(site);
  const { PublisherPageView } = await import('@/views/publisher-pages');
  return renderToStaticMarkup(await PublisherPageView({ locale, slug }));
}

beforeEach(() => {
  currentSite.mockReset();
});

const cases = (['arizona', 'los-angeles', 'sf-bay', 'austin'] as const).flatMap((key) => [
  [key, 'en'] as const,
  [key, 'zh'] as const,
]);

describe('every site profile starts with the mailbox marked as not receiving mail', () => {
  it.each(Object.keys(siteProfiles))('%s', (key) => {
    expect(siteProfiles[key as keyof typeof siteProfiles].publisher.contactEmailReceivesMail).toBe(false);
  });
});

describe('/contact and /privacy while the mailbox does not receive mail', () => {
  it.each(cases)('%s in %s: no address, and /contact has the message form', async (key, locale) => {
    const site = siteProfiles[key];
    const contact = await render('contact', locale, site);
    const privacy = await render('privacy', locale, site);

    for (const html of [contact, privacy]) {
      expect(html).not.toContain(site.publisher.contactEmail);
      expect(html).not.toContain('mailto:');
    }

    expect(contact).toContain('id="contact-message-form"');
    expect(contact).toContain('name="contact"');
    expect(contact).toContain('name="message"');
    expect(contact).toContain('name="company_website"');
    expect(contact).toContain(locale === 'zh' ? '送出訊息' : 'Send message');
    expect(contact).toContain(locale === 'zh' ? '請使用本頁的留言表單' : 'use the message form on this page');
    expect(privacy).toContain(locale === 'zh' ? '透過聯絡頁的留言表單' : 'through the form on our contact page');
  });
});

describe('/contact and /privacy once the mailbox receives mail', () => {
  it.each(['en', 'zh'] as const)('%s: the address comes back next to the form', async (locale) => {
    const site = withWorkingMailbox(siteProfiles.arizona);
    const contact = await render('contact', locale, site);
    const privacy = await render('privacy', locale, site);

    expect(contact).toContain('href="mailto:hello@chinesearizona.com"');
    expect(contact).toContain(locale === 'zh' ? '請寄信至 hello@chinesearizona.com' : 'email hello@chinesearizona.com');
    expect(contact).toContain('id="contact-message-form"');
    expect(privacy).toContain('hello@chinesearizona.com');
  });
});
