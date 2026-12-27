import Link from 'next/link';
import { headers } from 'next/headers';

import { getCurrentArticlesAsync } from '@/lib/content';
import { isNewsFresh } from '@/lib/news-freshness';
import { PAGE_LOCALE_HEADER, withLocale } from '@/lib/routing';
import { hasLiveNewsData } from '@/lib/site-config';
import { getCurrentSiteProfile } from '@/lib/site-config.server';

// Shown for any URL that does not exist. It renders inside the root layout,
// so visitors keep the normal header and footer. The proxy passes the request
// path's language in a header, so Chinese URLs lead with Chinese and link to
// Chinese pages; the other language follows underneath (issue #561).
export default async function NotFound() {
  const site = await getCurrentSiteProfile();
  const zh = (await headers()).get(PAGE_LOCALE_HEADER) === 'zh';
  const locale = zh ? 'zh' : 'en';
  // News is offered only while its newest story is at most 30 days old.
  const newsIsFresh =
    hasLiveNewsData(site) && isNewsFresh((await getCurrentArticlesAsync(1, site)).map((article) => article.publishedAt));
  const links = [
    { href: '/business', en: 'Browse businesses', zh: '瀏覽商家' },
    ...(newsIsFresh ? [{ href: site.news.routePath, en: 'News', zh: '新聞' }] : []),
    { href: '/', en: 'Home', zh: '首頁' },
  ];
  const pick = (en: string, zhText: string) => (zh ? zhText : en);
  const other = (en: string, zhText: string) => (zh ? en : zhText);

  return (
    <section className="flex flex-1 items-center bg-[#f7f1e8] px-4 py-16 text-[#2c2722] sm:px-6">
      <div className="mx-auto w-full max-w-xl text-center">
        <p className="text-sm font-semibold tracking-[0.2em] text-[#bd2730]">404</p>
        <h1 className="mt-3 font-display text-3xl font-semibold sm:text-4xl">
          {pick("We couldn't find that page", '找不到這個頁面')}
        </h1>
        <p className="mt-2 text-lg text-[#5f554c]">{other("We couldn't find that page", '找不到這個頁面')}</p>
        <p className="mt-4 text-base leading-7 text-[#6d6258]">
          {pick(
            'The link may be old or the page may have moved. Try a search, or pick a place to start.',
            '連結可能已過期或頁面已移動。請試試搜尋，或從下面開始瀏覽。'
          )}
          <br />
          {other(
            'The link may be old or the page may have moved. Try a search, or pick a place to start.',
            '連結可能已過期或頁面已移動。請試試搜尋，或從下面開始瀏覽。'
          )}
        </p>

        <form action={withLocale(locale, '/business')} method="get" role="search" className="mt-8 flex gap-2">
          <label htmlFor="not-found-search" className="sr-only">
            {pick(`Search ${site.brandName}`, `搜尋 ${site.brandName}`)}
          </label>
          <input
            id="not-found-search"
            name="q"
            type="search"
            placeholder={pick('Search businesses / 搜尋商家', '搜尋商家 / Search businesses')}
            className="h-12 min-w-0 flex-1 rounded-md border border-[#ddd1c4] bg-white px-4 text-base outline-none focus:border-[#bd2730]"
          />
          <button
            type="submit"
            className="h-12 rounded-md bg-[#bd2730] px-5 text-sm font-semibold text-white transition hover:bg-[#a91f27]"
          >
            {pick('Search 搜尋', '搜尋 Search')}
          </button>
        </form>

        <nav aria-label={pick('Helpful links', '常用連結')} className="mt-6 flex flex-wrap justify-center gap-3">
          {links.map((link) => (
            <Link
              key={link.href}
              href={withLocale(locale, link.href)}
              className="inline-flex h-10 items-center rounded-md border border-[#ddd1c4] bg-white/70 px-4 text-sm font-semibold text-[#2c2722] transition hover:border-[#bd2730] hover:text-[#bd2730]"
            >
              {pick(link.en, link.zh)} · {other(link.en, link.zh)}
            </Link>
          ))}
        </nav>
      </div>
    </section>
  );
}
