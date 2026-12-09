const { test, expect } = require('@playwright/test');

test('homepage loads and core controls are available', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle(/Read Easy/i);
  await page.locator('#globalSearchForm button').click();
  await expect(page.locator('#globalSearchInput')).toBeVisible();
  await expect(page.locator('#rebQuickUpload')).toBeVisible();

  // Catch uncaught JavaScript errors without treating third-party network
  // warnings as application failures.
  expect(pageErrors, 'uncaught browser JavaScript errors').toEqual([]);
});

test('mobile bottom navigation exposes six destinations', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The bottom navigation is a mobile layout.');

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const navItems = page.locator('nav#mainRadialNav .radial-item:visible');
  await expect(navItems).toHaveCount(6);

  const labels = (await navItems.locator('.label').allTextContents())
    .map(label => label.trim().toLowerCase());
  for (const expected of ['home', 'books', 'courses', 'products', 'videos', 'shorts']) {
    expect(labels).toContain(expected);
  }
});

test('upload entry point opens the upload category choices', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#rebQuickUpload').click();
  await expect(page.locator('#uploadCategoryBar')).toBeVisible();
  await expect(page.locator('#uploadOptions .upload-option')).toHaveCount(6);
});
