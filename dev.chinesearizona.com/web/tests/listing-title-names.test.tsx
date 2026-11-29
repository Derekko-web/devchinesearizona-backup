import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

// The line under a listing's title shows the name in the other language, once,
// and only when it differs (#574: the Chinese page repeated the Chinese name).

vi.mock('next/link', () => ({
  default: ({ href, children, ...props }: { href: string; children: ReactNode; [key: string]: unknown }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('next/image', () => ({
  // eslint-disable-next-line @next/next/no-img-element
  default: ({ alt, src }: { alt: string; src: string }) => <img alt={alt} src={String(src)} />,
}));

vi.mock('@/components/forms/ReportIssueForm', () => ({
  ReportIssueForm: () => <form data-testid="report-issue-form" />,
}));

function titleAndNextLine(html: string) {
  const match = html.match(/<h1[^>]*>([^<]*)<\/h1>(?:<p[^>]*>([^<]*)<\/p>)?/);
  return { title: match?.[1], below: match?.[2] };
}

describe('listing title names', () => {
  it('shows the English name under the Chinese title on the Chinese page, and the reverse on the English page', async () => {
    const { BusinessDetailPageView } = await import('@/views/site-pages');
    const slug = 'eastern-art-academy-phoenix';

    const zh = titleAndNextLine(renderToStaticMarkup(await BusinessDetailPageView({ locale: 'zh', slug })));
    expect(zh).toEqual({ title: '新東方中文藝術學院', below: 'Eastern Art Academy' });

    const en = titleAndNextLine(renderToStaticMarkup(await BusinessDetailPageView({ locale: 'en', slug })));
    expect(en).toEqual({ title: 'Eastern Art Academy', below: '新東方中文藝術學院' });
  });
});
