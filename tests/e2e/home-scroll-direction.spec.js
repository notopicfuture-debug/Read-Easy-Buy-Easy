const { test, expect } = require('@playwright/test');

test('home header, bottom navigation and upload shortcut follow scroll direction', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { document.body.style.minHeight = '2400px'; window.scrollTo(0, 0); });
  const body = page.locator('body');
  const header = page.locator('#rebSiteHeader');
  const nav = page.locator('#mainRadialNav');
  const upload = page.locator('#rebQuickUpload');

  await expect(body).not.toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeVisible();
  await expect(nav).toBeVisible();
  await expect(upload).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, 420));
  await page.waitForTimeout(80);
  await expect(body).not.toHaveClass(/reb-scroll-chrome-hidden/);

  await page.evaluate(() => window.scrollTo(0, 180));
  await page.waitForTimeout(80);
  await expect(body).toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeHidden();
  await expect(nav).toBeHidden();
  await expect(upload).toBeHidden();

  await page.evaluate(() => window.scrollTo(0, 280));
  await page.waitForTimeout(80);
  await expect(body).not.toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeVisible();
  await expect(nav).toBeVisible();
  await expect(upload).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(80);
  await expect(body).not.toHaveClass(/reb-scroll-chrome-hidden/);
});

test('home chrome remains visible at the top of the page', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { document.body.style.minHeight = '1800px'; window.scrollTo(0, 0); });
  await expect(page.locator('#rebSiteHeader')).toBeVisible();
  await expect(page.locator('#mainRadialNav')).toBeVisible();
  await expect(page.locator('#rebQuickUpload')).toBeVisible();
});
