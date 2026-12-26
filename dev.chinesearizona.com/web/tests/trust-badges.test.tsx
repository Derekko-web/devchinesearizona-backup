import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';

import { TrustBadges } from '@/components/TrustBadges';

describe('TrustBadges', () => {
  it('labels a paid placement separately from status and verification in each language', () => {
    const en = renderToStaticMarkup(<TrustBadges locale="en" sponsored />);
    const zh = renderToStaticMarkup(<TrustBadges locale="zh" sponsored />);
    expect(en).toContain('Sponsored');
    expect(zh).toContain('贊助');
    expect(en).not.toMatch(/Featured|Verified/i);
    expect(zh).not.toMatch(/精選|驗證/);
  });

  // The highlighted listings are hand-picked, not ranked by popularity data,
  // so the badge must not claim they are the "most popular".
  it('labels hand-picked listings as Featured, not Most Popular', () => {
    const en = renderToStaticMarkup(<TrustBadges locale="en" mostPopular />);
    const zh = renderToStaticMarkup(<TrustBadges locale="zh" mostPopular />);

    expect(en).toContain('Featured');
    expect(en).not.toContain('Most Popular');
    expect(zh).toContain('精選');
    expect(zh).not.toContain('人氣熱門');
  });
});
