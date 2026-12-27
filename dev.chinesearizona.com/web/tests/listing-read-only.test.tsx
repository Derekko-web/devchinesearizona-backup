import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';

import * as directory from '@/lib/directory';
import * as mode from '@/lib/directory-mode';
import { BusinessDetailPageView } from '@/views/business-detail-page';

afterEach(() => vi.restoreAllMocks());

it('keeps phone and directions but removes all Arizona write prompts while read-only', async () => {
  const business = await directory.getDirectoryBusinessBySlug('yes-cafe-chandler');
  expect(business).toBeTruthy();
  vi.spyOn(directory, 'getDirectoryBusinessBySlug').mockResolvedValue(business);
  vi.spyOn(directory, 'getDirectoryBusinesses').mockResolvedValue([]);
  vi.spyOn(mode, 'isReadOnlyDirectory').mockReturnValue(true);
  const rendered = await BusinessDetailPageView({ locale: 'en', slug: 'yes-cafe-chandler' });
  const html = renderToStaticMarkup(rendered);
  expect(html).toContain('Reports and claims are paused');
  expect(html).toContain('href="tel:');
  expect(html).not.toContain('id="suggest-change"');
  expect(html).not.toContain('data-testid="report-row"');
  expect(html).not.toContain('Claim this listing free');
  expect(html).not.toContain('Promote this business');
});
