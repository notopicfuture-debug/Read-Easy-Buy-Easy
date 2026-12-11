test('the profile and search header hides on downward scroll and returns on upward scroll', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { document.body.style.minHeight = '2400px'; window.scrollTo(0, 0); });
  const body = page.locator('body');
  const header = page.locator('#rebSiteHeader');
  await expect(header).toBeVisible();
  await expect(header).toHaveCSS('position', 'fixed');

  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(body).toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeHidden();

  await page.evaluate(() => window.scrollTo(0, 500));
  await expect(body).not.toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeVisible();
  await expect.poll(async () => header.evaluate(node => Math.round(node.getBoundingClientRect().top))).toBe(0);
});

