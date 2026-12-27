import { expect, test, devices } from '@playwright/test';

test.describe('public navigation and localization', () => {
  test('desktop primary navigation moves between core public sections', async ({ page }) => {
    await page.goto('/');

    await expect(page).toHaveTitle(/ChineseArizona/);
    await expect(
      page.getByRole('heading', { name: "Your Guide to Arizona's Chinese Community" })
    ).toBeVisible();

    const primaryNav = page.locator('nav').first();
    await primaryNav.getByRole('link', { name: 'Business 商家' }).click();
    await expect(page).toHaveURL(/\/business$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Chinese Businesses' })).toBeVisible();

    await primaryNav.getByRole('link', { name: 'Community 社區' }).click();
    await expect(page).toHaveURL(/\/community$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Find your people in Arizona.' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Chinese Schools' })).toBeVisible();
  });

  test('locale switching preserves the current directory filters', async ({ page }) => {
    await page.goto('/business?q=china%20chili&city=Phoenix&category=dining&sort=featured');

    await expect(page.getByRole('heading', { level: 1, name: 'Chinese Businesses' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'China Chili' })).toBeVisible();

    await page
      .getByRole('navigation', { name: 'Language switcher' })
      .getByRole('link', { name: 'Chinese' })
      .click();

    await expect(page.getByRole('heading', { level: 1, name: '華人商家' })).toBeVisible();
    await expect(page.getByRole('heading', { level: 3, name: 'China Chili' })).toBeVisible();

    const switchedUrl = new URL(page.url());
    expect(switchedUrl.pathname).toBe('/zh/business');
    expect(switchedUrl.searchParams.get('q')).toBe('china chili');
    expect(switchedUrl.searchParams.get('city')).toBe('Phoenix');
    expect(switchedUrl.searchParams.get('category')).toBe('dining');
    expect(switchedUrl.searchParams.get('sort')).toBe('featured');
  });
});

test.describe('mobile navigation', () => {
  test.use({
    deviceScaleFactor: devices['iPhone 13'].deviceScaleFactor,
    hasTouch: devices['iPhone 13'].hasTouch,
    isMobile: devices['iPhone 13'].isMobile,
    userAgent: devices['iPhone 13'].userAgent,
    viewport: devices['iPhone 13'].viewport,
  });

  test('opens the mobile menu and navigates through visible menu links', async ({ page }) => {
    await page.goto('/');

    const menuButton = page.getByRole('button', { name: 'Open menu' });
    await expect(menuButton).toBeVisible();
    await expect(menuButton).toHaveAttribute('aria-expanded', 'false');

    await menuButton.click();
    await expect(page.getByRole('button', { name: 'Close menu' })).toHaveAttribute('aria-expanded', 'true');

    const primaryNav = page.locator('nav').first();
    const mobileBusinessLink = primaryNav.getByRole('link', { name: 'Business 商家' }).last();
    await expect(mobileBusinessLink).toBeVisible();
    await mobileBusinessLink.click();

    await expect(page).toHaveURL(/\/business$/);
    await expect(page.getByRole('heading', { level: 1, name: 'Chinese Businesses' })).toBeVisible();
  });

  test('home first screen shows at once, with the whole search box on screen (#595)', async ({ page }) => {
    await page.goto('/zh');

    const heading = page.locator('h1');
    await expect(heading).toHaveText('亞利桑那華人社區指南');

    // No entrance fade: nothing in the hero is animated in.
    const hero = page.locator('section', { has: heading });
    const animated = await hero.evaluate(
      (section) => [section, ...section.querySelectorAll('*')].filter((el) => getComputedStyle(el).animationName !== 'none').length
    );
    expect(animated).toBe(0);

    // The title breaks after the place name (亞利桑那 / 華人社區指南), not inside a word.
    const lineTops = await heading
      .locator('span')
      .evaluateAll((spans) => spans.map((span) => Math.round(span.getBoundingClientRect().top)));
    expect(lineTops).toHaveLength(2);
    expect(lineTops[1]).toBeGreaterThan(lineTops[0]);

    // The keyword box, the city and the Search button all sit inside the first phone screen.
    const searchButton = page.locator('form[action="/zh/business"] button[type="submit"]');
    const box = await searchButton.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.y + box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  });
});

test.describe('directory on a phone', () => {
  test.use({
    deviceScaleFactor: devices['iPhone 13'].deviceScaleFactor,
    hasTouch: devices['iPhone 13'].hasTouch,
    isMobile: devices['iPhone 13'].isMobile,
    userAgent: devices['iPhone 13'].userAgent,
    viewport: devices['iPhone 13'].viewport,
  });

  test('shows results first and folds the filters behind one button (#600)', async ({ page }) => {
    await page.goto('/zh/business');

    // The first listing starts inside the first screen.
    const firstListing = page.locator('article').first();
    await expect(firstListing).toBeVisible();
    const top = (await firstListing.boundingBox())!.y;
    expect(top).toBeLessThan(page.viewportSize()!.height);

    // One search box; the filters stay folded until the 篩選 button is tapped.
    await expect(page.locator('input[name="q"]')).toHaveCount(1);
    const city = page.getByLabel('城市');
    await expect(city).toBeHidden();
    const toggle = page.getByRole('button', { name: '篩選', exact: true });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(city).toBeVisible();

    await city.selectOption('Phoenix');
    await page.getByRole('button', { name: '套用篩選' }).click();
    await expect(page).toHaveURL(/city=Phoenix/);
    await expect(page.getByRole('button', { name: /篩選\s*1/ })).toBeVisible();
  });

  test('counts pending filters and clears them without a submitted search', async ({ page }) => {
    await page.goto('/business');
    const form = page.getByRole('search', { name: 'Search businesses' });
    const toggle = form.getByRole('button', { name: /Filters/ });
    await form.getByLabel('Search', { exact: true }).fill('noodles');
    await toggle.click();
    const city = form.getByLabel('City');
    const category = form.getByLabel('Category');
    const sort = form.getByLabel('Sort');
    await city.selectOption('Phoenix');
    await category.selectOption('dining');
    await sort.selectOption('distance');
    await sort.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveAccessibleName(/Filters\s*3/);
    await toggle.click();
    await form.getByRole('link', { name: 'Clear filters' }).click();
    await expect(form.getByLabel('Search', { exact: true })).toHaveValue('');
    await expect(city).toHaveValue('');
    await expect(category).toHaveValue('');
    await expect(sort).toHaveValue('featured');
    await expect(toggle).toHaveAccessibleName('Filters');
  });
});

test.describe('directory discovery', () => {
  for (const [path, width] of [['/business', 1280], ['/zh/business', 390]] as const) {
    test(`selects city and distance in a single search on ${path}`, async ({ page, baseURL }) => {
      const origin = new URL(baseURL!).origin;
      await page.route('**/*', (route) =>
        new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      const form = page.getByRole('search');
      if (width < 1024) await form.getByRole('button', { name: '篩選', exact: true }).click();
      const city = form.locator('select[name="city"]');
      const sort = form.locator('select[name="sort"]');
      const distance = sort.locator('option[value="distance"]');
      await expect(distance).toBeDisabled();
      await city.selectOption('Phoenix');
      await expect(distance).toBeEnabled();
      await sort.selectOption('distance');
      await expect(distance).toHaveText(path.startsWith('/zh') ? '有座標優先' : 'Mapped first');
      await expect(sort).toHaveAccessibleDescription(path.startsWith('/zh') ? /不使用您的位置/ : /Your location stays private/);
      await city.selectOption('');
      await expect(distance).toBeDisabled();
      await expect(sort).toHaveValue('featured');
      await sort.selectOption('newest');
      await city.selectOption('Phoenix');
      await city.selectOption('');
      await expect(sort).toHaveValue('newest');
      await city.selectOption('Phoenix');
      await sort.selectOption('distance');
      await form.getByRole('button', { name: width < 1024 ? '套用篩選' : 'Search', exact: true }).click();
      await expect(page).toHaveURL(/sort=distance/);
      expect(new URL(page.url()).searchParams.get('city')).toBe('Phoenix');
      await expect(sort).toHaveValue('distance');
      await expect(page.getByTestId('map-order-summary')).toBeVisible();
    });
  }

  test('searches, filters, and opens a business detail page', async ({ page }) => {
    await page.goto('/business');

    // One search form for the page (#600); on a desktop its filters show as a row.
    const filters = page.getByRole('search', { name: 'Search businesses' });
    await expect(page.locator('input[name="q"]')).toHaveCount(1);
    await filters.getByLabel('Search', { exact: true }).fill('china chili');
    await filters.getByLabel('City').selectOption('Phoenix');
    await filters.getByLabel('Category').selectOption('dining');
    await filters.getByRole('button', { name: 'Search', exact: true }).click();

    await expect(page).toHaveURL(/\/business\?/);
    await expect(page.getByText(/^Showing \d+-\d+ of \d+$/)).toBeVisible();

    const filteredUrl = new URL(page.url());
    expect(filteredUrl.searchParams.get('q')).toBe('china chili');
    expect(filteredUrl.searchParams.get('city')).toBe('Phoenix');
    expect(filteredUrl.searchParams.get('category')).toBe('dining');

    const chinaChiliListing = page.locator('article', {
      has: page.getByRole('heading', { level: 3, name: 'China Chili' }),
    });
    await expect(chinaChiliListing).toBeVisible();
    // Compact card (#603): category and city, then the whole card opens the listing.
    await expect(chinaChiliListing.getByText('Dining · Phoenix')).toBeVisible();

    await chinaChiliListing.getByRole('link', { name: 'China Chili' }).click();

    await expect(page).toHaveURL(/\/business\/china-chili-phoenix$/);
    await expect(page.getByRole('heading', { level: 1, name: 'China Chili' })).toBeVisible();
    await expect(page.getByRole('link', { name: /Call \(602\) 266-4463/ })).toHaveAttribute(
      'href',
      'tel:+16022664463'
    );
    await expect(page.getByRole('heading', { level: 2, name: 'About China Chili' })).toBeVisible();
    // The report form opens from one small row at the bottom (#598).
    await expect(page.getByText('Log in to report an issue')).toBeHidden();
    await page.getByText('Report a problem', { exact: true }).click();
    await expect(page.getByText('Log in to report an issue')).toBeVisible();
  });

  test('renders city-domain directory data from forwarded host headers', async ({ browser, baseURL }) => {
    const context = await browser.newContext({
      baseURL,
      extraHTTPHeaders: {
        'x-forwarded-host': 'www.chineseaustin.com',
        'x-forwarded-proto': 'https',
      },
    });

    try {
      const page = await context.newPage();
      await page.goto('/business');

      await expect(page.getByRole('link', { name: /ChineseAustin Austin bilingual guide/ })).toBeVisible();
      const gorges = page.locator('article', {
        has: page.getByRole('heading', { level: 3, name: 'House of Three Gorges' }),
      });
      await expect(gorges).toBeVisible();
      // Compact cards show "category · city" (#603).
      await expect(gorges.getByText(/ · Austin$/)).toBeVisible();
      await expect(page.getByRole('heading', { level: 3, name: 'China Chili' })).toHaveCount(0);
    } finally {
      await context.close();
    }
  });
});

test.describe('signed-out auth and form validation', () => {
  test('redirects protected dashboard access to login with the next path intact', async ({ page }) => {
    await page.goto('/dashboard');

    await expect(page).toHaveURL(/\/auth\/login\?next=%2Fdashboard$/);
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Join' })).toHaveAttribute(
      'href',
      '/auth/join?next=%2Fdashboard'
    );
  });

  test('keeps add-business submission behind a signed-out account prompt', async ({ page }) => {
    await page.goto('/add-business');

    await expect(page.getByRole('heading', { level: 1, name: 'Claim or add a business' })).toBeVisible();
    // The three boxes are in the page once, not once per screen size (#615).
    await expect(page.getByText('Quick approval', { exact: true })).toHaveCount(1);
    await expect(page.getByText('Account required')).toBeVisible();
    await expect(page.getByRole('heading', { level: 2, name: 'Log in to claim or add a business' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Log in or sign up' })).toHaveAttribute(
      'href',
      /\/auth\/login\?next=%2Fadd-business/
    );
  });

  test('names the listing and puts sign-in first when claiming from a listing page', async ({ page }) => {
    await page.goto('/add-business?businessName=China%20Chili&businessSlug=china-chili-phoenix');

    // The business name is the page heading and sign-in is on the first screen (#615).
    await expect(page.getByRole('heading', { level: 1, name: 'Sign in to claim China Chili' })).toBeVisible();
    await expect(page.getByText('Account required')).toBeVisible();
    const signIn = page.getByRole('link', { name: 'Log in or sign up' });
    await expect(signIn).toHaveAttribute('href', /\/auth\/login\?next=%2Fadd-business%3F.*china-chili-phoenix/);
    const signInBox = await signIn.boundingBox();
    const viewport = page.viewportSize();
    expect(signInBox && viewport && signInBox.y + signInBox.height <= viewport.height).toBe(true);
    await expect(page.getByRole('heading', { name: 'What happens next' })).toBeVisible();

    // Nothing repeats: no general intro, no three boxes, no generic workflow.
    await expect(page.getByRole('heading', { name: 'Claim or add a business' })).toHaveCount(0);
    await expect(page.getByText('Quick approval', { exact: true })).toHaveCount(0);
    await expect(page.getByText('From request to live profile')).toHaveCount(0);
  });

  test('validates login form fields before attempting authentication', async ({ page }) => {
    await page.goto('/auth/login');
    await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();

    await page.getByLabel('Email address').fill('not-an-email');
    await page.locator('#password').fill('123');
    await page.getByRole('button', { name: 'Sign in with email' }).click();

    await expect(page.getByText('Enter a valid email.')).toBeVisible();
    await expect(page.getByText('Password must be at least 6 characters.')).toBeVisible();

    await page.getByRole('button', { name: 'Show password' }).click();
    await expect(page.getByRole('button', { name: 'Hide password' })).toBeVisible();
    await expect(page.locator('#password')).toHaveAttribute('type', 'text');
  });

  test('typing in the reset-password email field keeps the page up (#653)', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await page.goto('/auth/reset-password');
    await expect(page.getByRole('heading', { name: 'Reset your password' })).toBeVisible();

    // Key by key, like a person types: each keystroke fires an input event.
    const email = page.getByLabel('Email address');
    await email.pressSequentially('not-an-email');
    await email.blur();

    await expect(page.getByText('Enter a valid email.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Reset my password!' })).toBeVisible();
    expect(pageErrors).toEqual([]);
  });
});

test.describe('business cards on a phone', () => {
  test.use({
    deviceScaleFactor: devices['iPhone 13'].deviceScaleFactor,
    hasTouch: devices['iPhone 13'].hasTouch,
    isMobile: devices['iPhone 13'].isMobile,
    userAgent: devices['iPhone 13'].userAgent,
    viewport: devices['iPhone 13'].viewport,
  });

  test('fits at least two no-photo listings in one phone screen (#603)', async ({ page }) => {
    await page.goto('/zh/business');

    const noPhotoCards = page.locator('article', { has: page.getByTestId('business-card-icon') });
    await expect(noPhotoCards.first()).toBeVisible();
    const heights = await noPhotoCards.evaluateAll((cards) =>
      cards.slice(0, 6).map((card) => card.getBoundingClientRect().height)
    );
    expect(heights.length).toBeGreaterThan(1);
    const screenHeight = page.viewportSize()!.height;
    for (const height of heights) {
      expect(height).toBeLessThan(screenHeight / 2);
    }
    // No stock picture on any card.
    await expect(page.locator('article img[src*="directory-ai-replacements"]')).toHaveCount(0);
  });
});
