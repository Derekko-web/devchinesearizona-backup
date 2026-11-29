import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  default: ({ alt, src, fill, ...props }: { alt: string; src: string; fill?: boolean; [key: string]: unknown }) => {
    void fill;
    // eslint-disable-next-line @next/next/no-img-element
    return <img alt={alt} src={String(src)} {...props} />;
  },
}));

describe('event detail page (#569)', () => {
  it("names the organizer and makes no claim that we verified it", async () => {
    const [{ EventDetailPageView }, { getEvents }] = await Promise.all([
      import('@/views/community-detail-pages'),
      import('@/lib/content'),
    ]);
    const marked = getEvents().filter((event) => event.verifiedOrganizer);
    expect(marked.length).toBeGreaterThan(0);

    for (const event of marked) {
      for (const locale of ['en', 'zh'] as const) {
        const html = renderToStaticMarkup((await EventDetailPageView({ locale, slug: event.slug }))!);
        const badge = html.slice(0, html.indexOf('<h1'));
        expect(badge, `${event.slug} ${locale}`).toContain(event.organizer.replace(/&/g, '&amp;').replace(/'/g, '&#x27;'));
        expect(html).not.toContain('Verified organizer');
        expect(html).not.toContain('已驗證主辦單位');
      }
    }
  });
});
