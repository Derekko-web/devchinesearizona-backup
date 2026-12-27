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
