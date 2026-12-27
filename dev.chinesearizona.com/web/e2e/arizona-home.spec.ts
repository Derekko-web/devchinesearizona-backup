import { expect, test } from '@playwright/test';

test('a name suggestion respects the city, supports dismissal and opens the selected listing', async ({ page }) => {
  await page.goto('/');
  const search = page.getByRole('combobox', { name: 'Search businesses or services' });
  const city = page.getByRole('combobox', { name: 'City', exact: true });
  await city.selectOption('Tempe');
  await search.fill('China Chili');
  await expect(search).toHaveAttribute('aria-expanded', 'false');
  await city.selectOption('Phoenix');
  await search.focus();
  await expect(page.getByRole('option', { name: /China Chili/ })).toBeVisible();
  await search.press('ArrowDown');
  await expect(page.getByRole('option', { selected: true, name: /China Chili/ })).toBeVisible();
  await search.press('Escape');
  await expect(search).toHaveValue('China Chili');
  await expect(search).toHaveAttribute('aria-expanded', 'false');
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/business\/china-chili-phoenix$/);
});

test('a phone reader can change languages without opening the menu and search by city', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto('/');
  const toggle = page.getByRole('button', { name: 'Open menu' });
  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await page.getByRole('navigation', { name: 'Language switcher' }).getByRole('link').click();
  await expect(page).toHaveURL(/\/zh$/);
  const form = page.getByRole('search');
  await form.locator('select[name=city]').selectOption('Phoenix');
  await form.locator('input[name=q]').fill('China Chili');
  await form.getByRole('button', { name: '搜尋' }).click();
  await expect(page.getByRole('heading', { level: 3, name: 'China Chili' })).toBeVisible();
  const url = new URL(page.url());
  expect(url.pathname).toBe('/zh/business');
  expect(url.searchParams.get('city')).toBe('Phoenix');
  expect(url.searchParams.get('q')).toBe('China Chili');
});

test('keyboard layout selection keeps listing links and follows the reader into a category', async ({ page }) => {
  await page.goto('/business');
  const cards = page.getByRole('radio', { name: 'Cards' });
  const compact = page.getByRole('radio', { name: 'Compact list' });
  const firstSummary = page.locator('article [data-summary]').first();
  const detailLinks = page.locator('article h3 a');
  const initialLinks = await detailLinks.evaluateAll(links => links.map(link => link.getAttribute('href')));
  expect(initialLinks.length).toBeGreaterThan(0);
  await expect(firstSummary).toBeVisible();
  await cards.press('ArrowRight');
  await expect(compact).toBeChecked();
  await expect(firstSummary).toBeHidden();
  expect(await detailLinks.evaluateAll(links => links.map(link => link.getAttribute('href')))).toEqual(initialLinks);
  await expect(page.locator('article [data-contact-action="call"]').first()).toBeVisible();

  await page.goto('/zh/business/category/dining');
  await expect(page.getByRole('radio', { name: '精簡清單' })).toBeChecked();
  await expect(page.locator('article [data-summary]').first()).toBeHidden();
  await page.getByRole('radio', { name: '精簡清單' }).press('ArrowLeft');
  await expect(page.getByRole('radio', { name: '卡片' })).toBeChecked();
  await expect(page.locator('article [data-summary]').first()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: '卡片' })).toBeChecked();
  await expect(page.locator('article [data-summary]').first()).toBeVisible();
});

test('each available city is reachable from the homepage with its listing count', async ({ page }) => {
  await page.goto('/');
  const options = await page.locator('select[name=city] option').evaluateAll(items =>
    items.map(option => (option as HTMLOptionElement).value).filter(Boolean)
  );
  expect(options.length).toBeGreaterThan(0);
  for (const city of options) {
    const params = new URLSearchParams({ city, sort: 'featured' });
    const link = page.locator(`main a[href="/business?${params}"]`).first();
    await expect(link).toBeVisible();
    await expect(link).toContainText(/\d+ business(es)?/);
  }
});
