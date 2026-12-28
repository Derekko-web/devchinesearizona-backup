import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

const pathnameMock = vi.fn(() => '/en');

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    [key: string]: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({
    alt,
    src,
    fill: _fill,
    ...props
  }: {
    alt: string;
    src: string;
    fill?: boolean;
    [key: string]: unknown;
  }) => {
    void _fill;
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img alt={alt} src={String(src)} {...props} />
    );
  },
}));

vi.mock('next/navigation', () => ({
  usePathname: () => pathnameMock(),
}));

vi.mock('@/components/forms/BusinessClaimForm', () => ({
  BusinessClaimForm: () => <form data-testid="business-claim-form" />,
}));

vi.mock('@/components/forms/ReportIssueForm', () => ({
  ReportIssueForm: () => <form data-testid="report-issue-form" />,
}));

const siteKeys = ['arizona', 'los-angeles', 'sf-bay', 'austin'] as const;
const allContactEmails = [
  'hello@chinesearizona.com',
  'hello@chineselosangeles.com',
  'hello@chinesesfbay.com',
  'hello@chineseaustin.com',
];

// The same profile with its mailbox turned on (#541): the address comes back.
function withWorkingMailbox<T extends { publisher: object }>(site: T): T {
  return { ...site, publisher: { ...site.publisher, contactEmailReceivesMail: true } };
}

describe('advertise plans', () => {
  it.each(['en', 'zh'] as const)('keeps the paused Arizona view limited to questions and browsing in %s', async (locale) => {
    vi.stubEnv('DIRECTORY_SOURCE', 'local');
    vi.stubEnv('DIRECTORY_PUBLIC_INTAKE_ONLY', '1');
    try {
      const { AdvertisePageView } = await import('@/views/advertise-page');
      const { siteProfiles } = await import('@/lib/site-config');
      const html = renderToStaticMarkup(<AdvertisePageView locale={locale} searchParams={{ plan: 'boost' }} />);
      const target = locale === 'zh' ? '/zh' : '';
      expect(html).toContain('href="' + target + '/contact#contact-message"');
      expect(html).toContain('href="' + target + '/business"');
      expect(html).toContain(target ? '不保證回覆' : 'reply is not guaranteed');
      expect(html).toContain(target ? '你不會收到自動確認信' : 'You will not receive an automatic confirmation email');
      expect(html).toContain(target ? '透過 Google 轉寄至本站負責人的私人 Gmail 信箱' : 'through Google to the directory owner’s private Gmail inbox');
      expect(html).not.toMatch(/<form|mailto:|boost|checkout|topic=/i);
      const other = renderToStaticMarkup(<AdvertisePageView locale={locale} site={siteProfiles.austin} />);
      expect(other).not.toContain('contact#contact-message');
      expect(other).not.toContain('Gmail');
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it('publishes the launch prices Derek approved on Nov 25, 2026', async () => {
    const { formatAdvertisePlanPrice, getAdvertisePlans } = await import('@/lib/advertise');
    const plans = getAdvertisePlans();
    const prices = Object.fromEntries(plans.map((plan) => [plan.id, formatAdvertisePlanPrice(plan, 'en')]));
    const founding = Object.fromEntries(plans.map((plan) => [plan.id, plan.foundingOffer?.en]));

    expect(prices).toEqual({
      'basic-listing': 'Free',
      'enhanced-listing': '$199/year',
      'sponsored-category': '$59/month or $590/year',
      boost: '$15/week',
      'homepage-spotlight': '$149/month',
      'bilingual-write-up': '$149 one time',
      'newsletter-slot': '$50 per send',
      'sponsored-article': '$250 one time',
    });
    expect(founding['enhanced-listing']).toContain('$99/year for the first 10 businesses');
    expect(founding['sponsored-category']).toContain('half price ($29.50/month or $295/year)');
    expect(founding['bilingual-write-up']).toBe('Free with a founding-year plan');
    expect(formatAdvertisePlanPrice(plans[2], 'zh')).toBe('$59／月 或 $590／年');
  });

  it('labels every paid placement Sponsored and never sells the Featured badge', async () => {
    const { getAdvertisePlans, sponsoredLabel } = await import('@/lib/advertise');

    for (const plan of getAdvertisePlans()) {
      const planText = JSON.stringify(plan);
      expect(planText).not.toMatch(/Featured|精選/);
      if (plan.labeledSponsored) {
        expect(plan.includes.some((item) => item.en.includes(sponsoredLabel) && item.zh.includes(sponsoredLabel))).toBe(
          true
        );
      }
    }
  });

  it('builds a ready-to-send inquiry email for the current city site', async () => {
    const [{ buildAdvertiseInquiryMailto }, { siteProfiles }] = await Promise.all([
      import('@/lib/advertise'),
      import('@/lib/site-config'),
    ]);

    const href = buildAdvertiseInquiryMailto(
      {
        name: ' Amy Chen ',
        businessName: 'Golden Tea House',
        contact: '512-555-0100',
        planId: 'sponsored-category',
        message: 'Interested in the dining category.',
      },
      'zh',
      withWorkingMailbox(siteProfiles.austin)
    );
    const url = new URL(href!);
    const subject = url.searchParams.get('subject') ?? '';
    const body = url.searchParams.get('body') ?? '';

    expect(href!.startsWith('mailto:hello@chineseaustin.com?')).toBe(true);
    expect(subject).toContain('Golden Tea House');
    expect(subject).toContain('ChineseAustin');
    expect(body).toContain('Name / 姓名: Amy Chen');
    expect(body).toContain('Reach me at / 聯絡方式: 512-555-0100');
    expect(body).toContain('Sponsored category spot / 分類贊助版位 ($59/month or $590/year)');
    expect(body).toContain('Site / 網站: chineseaustin.com');
    expect(body).toContain('Interested in the dining category.');

    const noPlan = new URL(
      buildAdvertiseInquiryMailto(
        { name: 'A', businessName: 'B', contact: 'c', planId: 'nope' },
        'en',
        withWorkingMailbox(siteProfiles.arizona)
      )!
    );
    expect(noPlan.searchParams.get('body')).toContain('Plan / 方案: Not sure yet / 尚未決定');
    expect(noPlan.pathname).toBe('hello@chinesearizona.com');

    // While the mailbox cannot receive mail, there is no email to open (#541).
    expect(buildAdvertiseInquiryMailto({ name: 'A', businessName: 'B', contact: 'c' }, 'en')).toBeNull();
  });
});

describe('AdvertisePageView', () => {
  it.each(siteKeys.flatMap((key) => [[key, 'en'] as const, [key, 'zh'] as const]))(
    'renders the %s site in %s with its own brand and prices, and no bouncing address',
    async (siteKey, locale) => {
      const [{ AdvertisePageView }, { siteProfiles }] = await Promise.all([
        import('@/views/advertise-page'),
        import('@/lib/site-config'),
      ]);
      const site = siteProfiles[siteKey];
      const html = renderToStaticMarkup(<AdvertisePageView locale={locale} site={site} />);

      expect(html).toContain(locale === 'zh' ? '廣告合作' : 'Advertise with us');
      // The mailbox cannot receive mail yet, so the address is not shown (#541).
      expect(html).not.toContain(site.publisher.contactEmail);
      expect(html).not.toContain('mailto:');
      expect(html).toContain(site.brandName);
      expect(html).toContain('$199');
      expect(html).toContain('$590');
      expect(html).toContain('Sponsored / 贊助');
      expect(html).toContain(locale === 'zh' ? '評論與評分絕不販售' : 'Reviews and ratings are never for sale');
      expect(html).toContain(locale === 'zh' ? '退款與取消政策' : 'Refunds and cancellation');
      // Pay-per-click is not on the price list and is hidden from owners (#468).
      expect(html).not.toMatch(/pay-per-click|按點擊付費/i);
      // Verified means an approved owner claim, free or paid, so it is not sold with Enhanced (#472).
      expect(html).toContain(
        locale === 'zh' ? '免費認領：核准認領後即可更新資料，並顯示「認證商家」標章' : 'get the Verified badge once we approve your claim'
      );
      expect(html).not.toContain(locale === 'zh' ? '確認資料後顯示驗證標章' : 'Verified badge once we confirm your details');
      expect(html).toContain(locale === 'zh' ? '創始年度方案附贈代寫雙語商家介紹' : 'Done-for-you bilingual write-up included with a founding year');
      expect(html).toContain('id="sponsored"');
      expect(html).toContain('id="advertise-inquiry"');
      expect(html).toContain('id="wechat"');
      expect(html).toContain(locale === 'zh' ? '微信號即將公布' : 'Our WeChat ID is coming soon');
      // The form sends to our server; the email app is only a second option (#474).
      expect(html).toContain(locale === 'zh' ? '送出詢問' : 'Send inquiry');
      expect(html).toContain(locale === 'zh' ? '一個工作天內回覆' : 'We reply within one business day.');
      expect(html).not.toContain(locale === 'zh' ? '用郵件程式開啟這則訊息' : 'Open this message in your email app');
      expect(html).toContain(
        locale === 'zh' ? '如需取消或退款，請用下方表單留言給我們。' : 'To cancel or ask for a refund, send us a message with the form below.'
      );
      expect(html).toContain('name="company_website"');
      expect(html).not.toContain(locale === 'zh' ? '用 Email 送出詢問' : 'Send inquiry by email');
      expect(html).toContain(`href="${locale === 'zh' ? '/zh' : ''}/add-business"`);
      // Owners on a site with database listings buy online from the dashboard (#408).
      // City sites with static listings keep the inquiry form for every plan.
      if (site.directory.listingSource.state === 'live') {
        expect(html).toContain(`href="${locale === 'zh' ? '/zh' : ''}/dashboard"`);
        expect(html).toContain(locale === 'zh' ? '在商家後台線上購買' : 'Buy online in your dashboard');
        expect(html).not.toContain(`href="${locale === 'zh' ? '/zh' : ''}/advertise?plan=enhanced-listing#contact"`);
        expect(html).toContain(`href="${locale === 'zh' ? '/zh' : ''}/advertise?plan=boost#contact"`);
      } else {
        expect(html).toContain(`href="${locale === 'zh' ? '/zh' : ''}/advertise?plan=enhanced-listing#contact"`);
        expect(html).not.toContain(locale === 'zh' ? '在商家後台線上購買' : 'Buy online in your dashboard');
      }
      for (const otherEmail of allContactEmails.filter((email) => email !== site.publisher.contactEmail)) {
        expect(html).not.toContain(otherEmail);
      }
    }
  );

  it.each(['en', 'zh'] as const)('shows the address again in %s once the mailbox receives mail (#541)', async (locale) => {
    const [{ AdvertisePageView }, { siteProfiles }] = await Promise.all([
      import('@/views/advertise-page'),
      import('@/lib/site-config'),
    ]);
    const html = renderToStaticMarkup(
      <AdvertisePageView locale={locale} site={withWorkingMailbox(siteProfiles.arizona)} />
    );

    expect(html).toContain('href="mailto:hello@chinesearizona.com"');
    expect(html).toContain(locale === 'zh' ? '用郵件程式開啟這則訊息' : 'Open this message in your email app');
    expect(html).toContain(locale === 'zh' ? '或寄信至 hello@chinesearizona.com' : 'or email hello@chinesearizona.com');
  });

  it('preselects the plan a visitor asked about', async () => {
    const { AdvertisePageView } = await import('@/views/advertise-page');
    const html = renderToStaticMarkup(<AdvertisePageView locale="en" searchParams={{ plan: 'boost' }} />);
    const ignored = renderToStaticMarkup(<AdvertisePageView locale="en" searchParams={{ plan: 'not-a-plan' }} />);

    expect(html).toMatch(/<option value="boost" selected="">/);
    expect(ignored).toMatch(/<option value="" selected="">/);
  });

  it('has city-aware metadata and a sitemap entry', async () => {
    const [{ advertiseMetadata }, { buildSitemap }, { siteProfiles }] = await Promise.all([
      import('@/lib/page-metadata'),
      import('@/app/sitemap'),
      import('@/lib/site-config'),
    ]);
    const metadata = advertiseMetadata('zh', siteProfiles.austin);
    const urls = (await buildSitemap()).map((entry) => entry.url);

    expect(metadata.title).toBe('廣告合作與價格 | ChineseAustin');
    expect(metadata.alternates?.canonical).toBe('https://chineseaustin.com/zh/advertise');
    expect(advertiseMetadata('en').title).toBe('Advertise with Us: Plans and Prices | ChineseArizona');
    expect(urls).toContain('https://chinesearizona.com/advertise');
  });
});

describe('links to the Advertise page', () => {
  it('appears in the footer in both languages', async () => {
    const Footer = (await import('@/components/Footer')).default;

    pathnameMock.mockReturnValue('/zh/community');
    const zhHtml = renderToStaticMarkup(<Footer />);
    pathnameMock.mockReturnValue('/en');
    const enHtml = renderToStaticMarkup(<Footer />);

    expect(zhHtml).toContain('href="/zh/advertise"');
    expect(zhHtml).toContain('廣告合作');
    expect(enHtml).toContain('href="/advertise"');
    expect(enHtml).toContain('>Advertise<');
  });

  it('appears on business pages and in the claim flow', async () => {
    const [{ AddBusinessPageView, BusinessDetailPageView }, { siteProfiles }] = await Promise.all([
      import('@/views/site-pages'),
      import('@/lib/site-config'),
    ]);

    const businessHtml = renderToStaticMarkup(
      await BusinessDetailPageView({
        locale: 'zh',
        slug: 'lunasia-dim-sum-house-alhambra',
        site: siteProfiles['los-angeles'],
      })
    );
    const claimHtml = renderToStaticMarkup(await AddBusinessPageView({ locale: 'en', site: siteProfiles.austin }));

    expect(businessHtml).toContain('href="/zh/advertise"');
    expect(businessHtml).toContain('推廣這家商家');
    expect(claimHtml).toContain('id="advertise-plans"');
    expect(claimHtml).toContain('href="/advertise"');
    expect(claimHtml).toContain('See plans and prices');
  });
});

describe('AdvertisePageView founding counter and later plans', () => {
  it('shows the exact founding spots left, closes a full offer and marks the newsletter slot as coming later', async () => {
    const [{ AdvertisePageView }, { defaultSiteProfile }] = await Promise.all([
      import('@/views/advertise-page'),
      import('@/lib/site-config'),
    ]);

    const en = renderToStaticMarkup(
      <AdvertisePageView
        locale="en"
        site={defaultSiteProfile}
        foundingSpotsLeft={{ 'enhanced-listing': 7, 'sponsored-category': 0 }}
      />
    );
    expect(en).toContain('7 of 10 founding spots left');
    expect(en).toContain('All 10 founding spots are taken');
    expect(en).toContain('Founding offer: $99/year for the first 10 businesses');
    expect(en).not.toContain('Founding offer: half price');
    expect(en).toContain('a founding price stays the same when you renew');
    expect(en).toContain('Coming later');
    expect(en).not.toContain('plan=newsletter-slot#contact');
    // The "Who runs this" box waits for real details.
    expect(en).not.toContain('advertise-contact-person');

    const zh = renderToStaticMarkup(
      <AdvertisePageView locale="zh" site={defaultSiteProfile} foundingSpotsLeft={{ 'enhanced-listing': 10, 'sponsored-category': 3 }} />
    );
    expect(zh).toContain('創始名額剩 10 / 10 個');
    expect(zh).toContain('創始名額剩 3 / 10 個');
    expect(zh).toContain('即將推出');
    expect(zh).toContain('續約時維持創始價格');
  });

  it('shows no counter when the number is unknown', async () => {
    const [{ AdvertisePageView }, { defaultSiteProfile }] = await Promise.all([
      import('@/views/advertise-page'),
      import('@/lib/site-config'),
    ]);

    const html = renderToStaticMarkup(<AdvertisePageView locale="en" site={defaultSiteProfile} />);
    expect(html).not.toContain('founding spots');
    expect(html).toContain('Founding offer: $99/year for the first 10 businesses');
  });
});
