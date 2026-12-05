import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/forms/ReportIssueForm', () => ({
  ReportIssueForm: ({ entitySlug }: { entitySlug: string }) => <div data-report-issue={entitySlug} />,
}));

// Arizona is UTC-7 all year. December 9, 2026 is a Wednesday.
function wednesday(time: string): Date {
  const [hour, minute] = time.split(':').map(Number);
  return new Date(Date.UTC(2026, 11, 9, hour + 7, minute));
}

async function renderListingAt(now: Date, locale: 'en' | 'zh', slug: string) {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(now);
  const { BusinessDetailPageView } = await import('@/views/site-pages');
  const rendered = await BusinessDetailPageView({ locale, slug });
  expect(rendered).toBeTruthy();
  return renderToStaticMarkup(rendered);
}

async function listingOpenAtNoonAndClosedLate() {
  const { getBusinessHoursToday, getDirectoryBusinesses } = await import('@/lib/directory');
  const businesses = await getDirectoryBusinesses({}, { limit: 1000 });
  const match = businesses.find(
    (business) =>
      getBusinessHoursToday(business, wednesday('12:00'))?.state === 'open' &&
      getBusinessHoursToday(business, wednesday('23:30'))?.state === 'closed'
  );
  expect(match).toBeDefined();
  return match!;
}

async function listingWithoutHours() {
  const { getDirectoryBusinesses } = await import('@/lib/directory');
  const businesses = await getDirectoryBusinesses({}, { limit: 1000 });
  const match = businesses.find((business) => business.hours.length === 0);
  expect(match).toBeDefined();
  return match!;
}

// The text right after a marker, enough to hold the short label it starts.
function after(html: string, marker: string): string {
  const index = html.indexOf(marker);
  return index === -1 ? '' : html.slice(index, index + 400);
}

const topBox = 'data-testid="hours-today"';
const sectionLabel = 'data-testid="hours-today-heading"';

afterEach(() => {
  vi.useRealTimers();
});

describe('listing page says whether the business is open right now (#649)', () => {
  it("says open now with today's hours at the top of the page during opening hours", async () => {
    const business = await listingOpenAtNoonAndClosedLate();
    const html = await renderListingAt(wednesday('12:00'), 'en', business.slug);

    expect(after(html, topBox)).toContain('data-hours-state="open"');
    expect(after(html, topBox)).toContain('Open now');
    expect(after(html, topBox)).toContain('Today ');
  });

  it('says closed now once the business has closed for the night', async () => {
    const business = await listingOpenAtNoonAndClosedLate();
    const html = await renderListingAt(wednesday('23:30'), 'en', business.slug);

    expect(after(html, topBox)).toContain('data-hours-state="closed"');
    expect(after(html, topBox)).toContain('Closed now');
  });

  it('repeats the label next to the business hours heading', async () => {
    const business = await listingOpenAtNoonAndClosedLate();
    const html = await renderListingAt(wednesday('12:00'), 'en', business.slug);

    expect(after(html, sectionLabel)).toContain('Open now');
    expect(html.indexOf(sectionLabel)).toBeGreaterThan(html.indexOf(topBox));
  });

  it('says it in Traditional Chinese on the Chinese page', async () => {
    const business = await listingOpenAtNoonAndClosedLate();

    expect(after(await renderListingAt(wednesday('12:00'), 'zh', business.slug), topBox)).toContain('營業中');
    expect(after(await renderListingAt(wednesday('23:30'), 'zh', business.slug), topBox)).toContain('休息中');
  });

  it('shows no label on a listing without hours', async () => {
    const business = await listingWithoutHours();
    const html = await renderListingAt(wednesday('12:00'), 'en', business.slug);

    expect(html).not.toContain(topBox);
    expect(html).not.toContain(sectionLabel);
  });
});
