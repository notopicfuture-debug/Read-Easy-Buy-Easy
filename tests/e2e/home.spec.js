const { test, expect } = require('@playwright/test');

async function openUploadCategoriesForUiTest(page) {
  // The real upload entry is protected by Supabase authentication and Creator Page
  // checks. This fixture opens only the already-rendered category chooser so its
  // six category forms can be tested without creating a test account or data.
  await page.evaluate(() => {
    const bar = document.getElementById('uploadCategoryBar');
    const options = document.getElementById('uploadOptions');
    document.body.classList.add('upload-category-open');
    bar.classList.add('open');
    options.style.display = 'grid';
  });
}

test('homepage loads and global search opens', async ({ page }) => {
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page).toHaveTitle(/Read Easy/i);
  await expect(page.locator('#rebQuickUpload')).toBeVisible();
  await page.locator('#globalSearchForm button').click();
  await expect(page.locator('#globalSearchInput')).toBeVisible();

  expect(pageErrors, 'uncaught browser JavaScript errors').toEqual([]);
});

test('mobile bottom navigation exposes the six requested destinations', async ({ page, isMobile }) => {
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

test('upload entry point keeps the sign-in and creator-page gate', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.locator('#rebQuickUpload').click();
  await expect(page.locator('#authOverlay')).toHaveClass(/open/, { timeout: 15000 });
});

test('all six upload categories reveal the correct form fields', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openUploadCategoriesForUiTest(page);

  const options = page.locator('#uploadOptions .upload-option');
  await expect(page.locator('#uploadCategoryBar')).toBeVisible();
  await expect(options).toHaveCount(6);

  const cases = [
    { kind: 'book', visible: ['#bookFields'], hidden: ['#courseFields', '#digitalFields', '#videoFields'], required: '#bookPdf' },
    { kind: 'course', visible: ['#courseFields'], hidden: ['#bookFields', '#digitalFields', '#videoFields'], required: '#courseVideo' },
    { kind: 'both', visible: ['#bookFields', '#courseFields'], hidden: ['#digitalFields', '#videoFields'], required: '#bookPdf' },
    { kind: 'digital', visible: ['#digitalFields'], hidden: ['#bookFields', '#courseFields', '#videoFields'], required: '#digitalVideo' },
    { kind: 'video', visible: ['#videoFields'], hidden: ['#bookFields', '#courseFields', '#digitalFields'], required: '#videoFile' },
    { kind: 'short', visible: ['#videoFields'], hidden: ['#bookFields', '#courseFields', '#digitalFields'], required: '#videoFile' }
  ];

  for (const item of cases) {
    await page.locator('#uploadOptions [data-kind="' + item.kind + '"]').click();
    for (const selector of item.visible) await expect(page.locator(selector)).toBeVisible();
    for (const selector of item.hidden) await expect(page.locator(selector)).toBeHidden();
    const activeSections = item.visible.map(selector => page.locator(selector));
    for (const section of activeSections) {
      const extraDetails = section.locator('details.upload-extra-details');
      if (await extraDetails.count()) await extraDetails.locator('summary').click();
    }
    await expect(page.locator(item.required)).toBeAttached();
    await expect(page.locator(item.required)).toBeEnabled();

    await page.locator('#backUploadOptions').click();
    await expect(page.locator('#uploadCategoryBar')).toBeVisible();
  }
});

test('upload forms require only their own core content and paid pricing currency', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openUploadCategoriesForUiTest(page);

  const cases = [
    { kind: 'short', section: '#videoFields', requiredCore: ['#videoTitle', '#videoFile'], optional: ['#videoDesc', '#videoCategory', '#videoThumb'], currencyHidden: true },
    { kind: 'video', section: '#videoFields', requiredCore: ['#videoTitle', '#videoFile'], optional: ['#videoDesc', '#videoCategory', '#videoThumb'], currencyHidden: true },
    { kind: 'book', section: '#bookFields', requiredCore: ['#bookTitle', '#bookPdf'], optional: ['#bookDesc', '#bookLanguage', '#bookCategory', '#bookThumb', '#bookAuthor'], currencyHidden: true },
    { kind: 'course', section: '#courseFields', requiredCore: ['#courseTitle', '#courseVideo'], optional: ['#courseDesc', '#courseCategory', '#courseThumb'], currencyHidden: true },
    { kind: 'digital', section: '#digitalFields', requiredCore: ['#digitalTitle', '#digitalFile', '#digitalAmount'], optional: ['#digitalDesc', '#digitalCategory', '#digitalThumb', '#digitalPreview', '#digitalVideo'], currencyHidden: false }
  ];

  for (const item of cases) {
    await page.locator('#uploadOptions [data-kind="' + item.kind + '"]').click();
    await expect(page.locator(item.section)).toBeVisible();
    const activeSection = page.locator(item.section);
    const extraDetails = activeSection.locator('details.upload-extra-details');
    if (await extraDetails.count()) await extraDetails.locator('summary').click();
    for (const selector of item.requiredCore) {
      await expect(page.locator(selector)).toBeEnabled();
    }
    for (const selector of item.optional) {
      await expect(page.locator(selector)).not.toHaveAttribute('required', '');
      await expect(page.locator(selector)).not.toHaveJSProperty('required', true);
    }
    await expect(page.locator('#sellerCurrencySection')).toHaveJSProperty('hidden', item.currencyHidden);
    await page.locator('#backUploadOptions').click();
  }

  await page.locator('#uploadOptions [data-kind="book"]').click();
  const bookExtras = page.locator('#bookFields details.upload-extra-details');
  if (await bookExtras.count() && !(await bookExtras.evaluate(details => details.open))) {
    await bookExtras.locator('summary').click();
  }
  await page.locator('#bookPrice').selectOption('Paid');
  await expect(page.locator('#sellerCurrencySection')).toHaveJSProperty('hidden', false);
  await expect(page.locator('#sellerCurrency')).toHaveJSProperty('required', true);
});


test('the profile and search header stays pinned while scrolling', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const header = page.locator('#rebSiteHeader');
  await expect(header).toBeVisible();
  await expect(header).toHaveCSS('position', 'fixed');
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect.poll(async () => header.evaluate(node => Math.round(node.getBoundingClientRect().top))).toBe(0);
});

test('content-specific feed cards use the requested responsive grid', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const layout = await page.evaluate(() => {
    const feed = document.getElementById('homeFeed');
    feed.replaceChildren();
    const classes = ['feed-card--compact', 'feed-card--short', 'feed-card--wide-mobile', 'feed-card--composite'];
    const cards = classes.map(className => {
      const card = document.createElement('article');
      card.className = 'feed-card ' + className;
      feed.append(card);
      return { className, columnStart: getComputedStyle(card).gridColumnStart, columnEnd: getComputedStyle(card).gridColumnEnd };
    });
    const columns = getComputedStyle(feed).gridTemplateColumns.split(' ').length;
    const composite = document.createElement('div');
    composite.className = 'feed-composite';
    feed.append(composite);
    return { cards, columns, width: window.innerWidth };
  });
  expect(layout.columns).toBe(2);
  const fullWidth = layout.width < 760;
  for (const card of layout.cards) {
    const shouldSpan = fullWidth && ['feed-card--wide-mobile', 'feed-card--composite'].includes(card.className);
    expect(card.columnStart).toBe(shouldSpan ? '1' : 'auto');
    expect(card.columnEnd).toBe(shouldSpan ? '-1' : 'auto');
  }
});

test('Home demo cards use the correct content-specific layouts', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('#homeFeed .feed-card').first()).toBeVisible();
  const result = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('#homeFeed .feed-card')];
    const find = title => cards.find(card => card.querySelector('.card-title')?.textContent.includes(title));
    const bundle = find('Build Your First Website');
    const product = find('Creator Starter Toolkit');
    const course = find('Learn Digital Skills');
    const video = find('A Little Nature Break');
    const short = find('Quick Nature Moment');
    return {
      bundleClass: bundle?.className, bundleParts: bundle?.querySelectorAll('.feed-composite > .composite-part').length,
      productClass: product?.className, productParts: product?.querySelectorAll('.feed-composite > .composite-part').length,
      courseClass: course?.className, videoClass: video?.className, shortClass: short?.className
    };
  });
  expect(result.bundleClass).toContain('feed-card--composite');
  expect(result.bundleParts).toBe(2);
  expect(result.productClass).toContain('feed-card--composite');
  expect(result.productParts).toBe(2);
  expect(result.courseClass).toContain('feed-card--wide-mobile');
  expect(result.videoClass).toContain('feed-card--wide-mobile');
  expect(result.shortClass).toContain('feed-card--short');
});

test('book author field stays visible for Book-only and Book + Course uploads', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openUploadCategoriesForUiTest(page);
  for (const kind of ['book', 'both']) {
    await page.locator('#uploadOptions [data-kind="' + kind + '"]').click();
    await expect(page.locator('#bookAuthor')).toBeVisible();
    await expect(page.locator('#bookAuthor')).toBeEnabled();
    await expect(page.locator('#bookAuthor')).not.toHaveJSProperty('required', true);
    await page.locator('#backUploadOptions').click();
  }
});

test('combined book and course uses one shared thumbnail and both upload tiles', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openUploadCategoriesForUiTest(page);
  await page.locator('#uploadOptions [data-kind="both"]').click();
  await expect(page.locator('#bookPdf').locator('xpath=ancestor::div[contains(@class,"upload-field")]').locator('.upload-file-picker-button')).toBeVisible();
  await expect(page.locator('#courseVideo').locator('xpath=ancestor::div[contains(@class,"upload-field")]').locator('.upload-file-picker-button')).toBeVisible();
  await expect(page.locator('#bookThumb').locator('xpath=ancestor::div[contains(@class,"upload-field")]').locator('.upload-file-picker-button')).toBeVisible();
  await expect(page.locator('#courseThumb').locator('xpath=ancestor::div[contains(@class,"upload-field")]')).toBeHidden();
});

test('digital product upload has product, thumbnail and optional video tiles', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openUploadCategoriesForUiTest(page);
  await page.locator('#uploadOptions [data-kind="digital"]').click();
  for (const id of ['digitalFile', 'digitalThumb', 'digitalVideo']) {
    await expect(page.locator('#' + id).locator('xpath=ancestor::div[contains(@class,"upload-field")]').locator('.upload-file-picker-button')).toBeVisible();
  }
  await expect(page.locator('#uploadForm .upload-actions .publish')).toBeVisible();
  await expect(page.locator('#uploadForm .upload-actions #backUploadOptions')).toBeVisible();
});

test('combined detail view offers book and course choices', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => window.rebShowDetails({
    type: 'Course', title: 'Sample Book + Course', desc: 'Sample combined listing',
    creator: 'Test creator', price: 'Free', bundleBookTitle: 'Sample Book',
    pdfUrl: 'https://example.com/sample.pdf',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
  }));
  await expect(page.locator('#detailContentChoices button')).toHaveCount(2);
  await expect(page.locator('#detailContentChoices')).toContainText('Book');
  await expect(page.locator('#detailContentChoices')).toContainText('Course');
  await page.locator('#detailContentChoices [data-choice="course"]').click();
  await expect(page.locator('#detailMediaStage video')).toBeVisible();
});

test('product with promo video offers separate product and video choices', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => window.rebShowDetails({
    type: 'Digital Product', title: 'Sample Product', desc: 'Sample product with video',
    creator: 'Test creator', price: 'Paid · 10 USD', fileUrl: 'https://example.com/product.zip',
    fileName: 'product.zip',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
  }));
  await expect(page.locator('#detailContentChoices button')).toHaveCount(2);
  await expect(page.locator('#detailContentChoices')).toContainText('Product');
  await expect(page.locator('#detailContentChoices')).toContainText('Video');
  await page.locator('#detailContentChoices [data-choice="product"]').click();
  await expect(page.locator('#detailMediaStage a')).toContainText('product.zip');
});
