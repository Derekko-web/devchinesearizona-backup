import { expect, test } from '@playwright/test';
import axe from 'axe-core';

// Run against the isolated fixture server in CI, or an already running private
// rehearsal at PLAYWRIGHT_BASE_URL. No sign-in, mail, analytics or live forms.
for (const width of [390, 1366]) {
  for (const language of ['en', 'zh']) {
    test(`reader pages render and have accessible text and links (${language}, ${width}px)`, async ({ page, baseURL }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.name + ' ' + error.message.slice(0, 80)));
      await page.setViewportSize({ width, height: 844 });
      await page.emulateMedia({ reducedMotion: 'reduce' });
      const origin = new URL(baseURL!).origin;
      await page.route('**/*', (route) => {
        return new URL(route.request().url()).origin === origin ? route.continue() : route.abort();
      });

      const prefix = language === 'zh' ? '/zh' : '';
      for (const path of [prefix || '/', prefix + '/business']) {
        const response = await page.goto(path);
        expect(response?.status()).toBe(200);
        await expect(page.locator('main h1').first()).toBeVisible();
        await expect(page.locator('footer a').first()).toBeVisible();
        await page.evaluate(async () => { await document.fonts.ready; });
        await page.addScriptTag({ content: axe.source });
        const issues = await page.evaluate(async () => {
          const engine = (window as Window & { axe?: typeof axe }).axe;
          if (!engine) throw new Error('Accessibility checks did not load');
          const results = await engine.run(document, {
            runOnly: { type: 'rule', values: ['color-contrast', 'target-size', 'document-title', 'html-has-lang'] },
          });
          return results.violations.map(({ id, nodes }) => ({ id, targets: nodes.map((node) => node.target) }));
        });
        expect.soft(issues, path).toEqual([]);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(page.locator('main h1').first()).toBeVisible();
        expect(errors, path).toEqual([]);
      }
    });
  }
}
