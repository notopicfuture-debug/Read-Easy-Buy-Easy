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

test('bottom navigation matches the header width and uses circular buttons', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The requested navigation treatment is mobile-first.');
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const metrics = await page.evaluate(() => {
    const headerPill = document.querySelector('#rebSiteHeader .logo').getBoundingClientRect();
    const nav = document.querySelector('#mainRadialNav').getBoundingClientRect();
    const buttons = [...document.querySelectorAll('#mainRadialNav .radial-item')].filter(node => getComputedStyle(node).display !== 'none').map(node => {
      const rect = node.getBoundingClientRect();
      return { width: rect.width, height: rect.height, radius: getComputedStyle(node).borderRadius };
    });
    return { header: { left: headerPill.left, right: headerPill.right }, nav: { left: nav.left, right: nav.right }, buttons };
  });
  expect(Math.abs(metrics.nav.left - metrics.header.left)).toBeLessThanOrEqual(3);
  expect(Math.abs(metrics.nav.right - metrics.header.right)).toBeLessThanOrEqual(3);
  expect(metrics.buttons).toHaveLength(6);
  for (const button of metrics.buttons) {
    expect(Math.abs(button.width - button.height)).toBeLessThanOrEqual(2);
    expect(button.radius).toBe('50%');
  }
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
    { kind: 'book', section: '#bookFields', requiredCore: ['#bookTitle', '#bookPdf'], optional: ['#bookDesc', '#bookLanguage', '#bookCategory', '#bookThumb'], currencyHidden: true },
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


test('the profile and search header hides on upward scroll and returns on downward scroll', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => { document.body.style.minHeight = '2400px'; window.scrollTo(0, 0); });
  const body = page.locator('body');
  const header = page.locator('#rebSiteHeader');
  await expect(header).toBeVisible();
  await expect(header).toHaveCSS('position', 'fixed');

  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(body).not.toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeVisible();

  await page.evaluate(() => window.scrollTo(0, 500));
  await expect(body).toHaveClass(/reb-scroll-chrome-hidden/);
  await expect(header).toBeHidden();
  await expect.poll(async () => header.evaluate(node => Math.round(node.getBoundingClientRect().top))).toBe(0);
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


test('book author field is directly visible for book-only and book-plus-course uploads', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await openUploadCategoriesForUiTest(page);
  await page.locator('#uploadOptions [data-kind="book"]').click();
  await expect(page.locator('#bookAuthor')).toBeVisible();
  await page.locator('#backUploadOptions').click();
  await page.locator('#uploadOptions [data-kind="both"]').click();
  await expect(page.locator('#bookAuthor')).toBeVisible();
});

test('demo feed cards receive the same content-specific layout classes as live cards', async ({ page, isMobile }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const demo = page.locator('#homeFeed .feed-card[data-demo="true"]');
  const video = demo.filter({ hasText: 'A Little Nature Break' });
  const course = demo.filter({ hasText: 'Learn Digital Skills' });
  const bundle = demo.filter({ hasText: 'Build Your First Website' });
  const book = demo.filter({ hasText: "The Beginner's Reading Guide" });
  const short = demo.filter({ hasText: 'Quick Nature Moment' });

  await expect(video).toHaveClass(/feed-card--wide/);
  await expect(course).toHaveClass(/feed-card--wide/);
  await expect(bundle).toHaveClass(/feed-card--wide/);
  await expect(bundle).toHaveClass(/feed-card--bundle/);
  await expect(bundle.locator('.card-dual-preview .card-dual-part')).toHaveCount(2);
  await expect(book).toHaveClass(/feed-card--compact/);
  await expect(short).toHaveClass(/feed-card--short/);

  const feedWidth = await page.locator('#homeFeed').evaluate(node => node.getBoundingClientRect().width);
  const videoWidth = await video.evaluate(node => node.getBoundingClientRect().width);
  if (isMobile) expect(videoWidth).toBeGreaterThan(feedWidth * 0.95);
  else expect(videoWidth).toBeLessThan(feedWidth * 0.7);
});

test('feed card layout keeps wide videos and compact books/products in the correct grid', async ({ page, isMobile }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const layout = await page.evaluate(() => {
    const root = document.getElementById('homeFeed');
    const wide = document.createElement('article');
    wide.className = 'feed-card feed-card--wide';
    const compact = document.createElement('article');
    compact.className = 'feed-card feed-card--compact';
    const short = document.createElement('article');
    short.className = 'feed-card feed-card--short';
    root.append(wide, compact, short);
    const result = {
      columns: getComputedStyle(root).gridTemplateColumns,
      wideColumnStart: getComputedStyle(wide).gridColumnStart,
      wideColumnEnd: getComputedStyle(wide).gridColumnEnd,
      compactColumn: getComputedStyle(compact).gridColumnStart,
      shortGridColumn: getComputedStyle(short).gridColumnStart
    };
    wide.remove();compact.remove();short.remove();
    return result;
  });
  expect(layout.columns.split(' ').length).toBe(2);
  expect(layout.wideColumnStart).toBe(isMobile ? '1' : 'auto');
  expect(layout.wideColumnEnd).toBe(isMobile ? '-1' : 'auto');
  expect(layout.compactColumn).toBe('auto');
  expect(layout.shortGridColumn).toBe('auto');
});


test('content details open as a full-screen viewer with a close control instead of Back', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => window.rebShowDetails({
    type: 'Course', title: 'Full-screen sample course', desc: 'Course detail page',
    creator: 'Test creator', price: 'Free', bundleBookTitle: 'Sample Book',
    pdfUrl: 'https://example.com/sample-book.pdf',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
  }));
  await expect(page.locator('#detailOverlay')).toHaveClass(/content-viewer-open/);
  await expect(page.locator('#detailOverlay .close-detail')).toBeHidden();
  await expect(page.locator('#detailMediaStage iframe')).toBeVisible();
  await expect(page.locator('#detailContentChoices button')).toHaveCount(2);
  await page.locator('#detailContentChoices button[data-choice="course"]').click();
  await expect(page.locator('#detailMediaStage video')).toBeVisible();
  const mediaBottom = await page.locator('#detailMediaStage').evaluate(node => node.getBoundingClientRect().bottom);
  const choicesTop = await page.locator('#detailContentChoices').evaluate(node => node.getBoundingClientRect().top);
  expect(choicesTop).toBeGreaterThanOrEqual(mediaBottom);
  await page.keyboard.press('Escape');
  await expect(page.locator('#detailOverlay')).not.toHaveClass(/open/);
});

test('short video opens in the full-screen vertical Shorts viewer', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => window.rebShowDetails({
    type: 'Short', title: 'Full-screen sample Short', desc: 'Vertical short video',
    creator: 'Test creator', price: 'Free',
    videoUrl: 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4'
  }));
  await expect(page.locator('#shortsViewer')).toHaveClass(/open/);
  const shortCards = page.locator('#shortsViewer .short-item');
  await expect(shortCards.first()).toBeVisible();
  await expect(page.locator('#shortsViewer .short-item').filter({ hasText: 'Full-screen sample Short' })).toHaveCount(1);
  await expect(page.locator('#shortsViewer .short-video').first()).toBeVisible();
  await page.locator('#shortsClose').click();
  await expect(page.locator('#shortsViewer')).not.toHaveClass(/open/);
});


test('Shorts Use This Sound opens the editor with video, sound, filter and text tools', async ({ page }) => {
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('reb:use-short-sound', {
      detail: { post: { id: 'editor-smoke-test', title: 'Sample Short', creator_name: 'Creator', video_url: '' } }
    }));
  });
  await expect(page.locator('#rebShortEditor')).toHaveClass(/open/);
  await expect(page.locator('#rebEditorVideoFile')).toBeVisible();
  await expect(page.locator('#rebEditorAudioFile')).toBeVisible();
  await expect(page.locator('#rebEditorFilter option')).toHaveCount(6);
  await expect(page.locator('#rebEditorText')).toBeVisible();
  await expect(page.locator('#rebEditorAudioPreview')).toBeVisible();
});


test('mobile Shorts editor fits the viewport and renders an edited video', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'This export check targets the mobile Chromium project.');

  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent('reb:use-short-sound', {
      detail: { post: { id: 'mobile-editor-test', title: 'Mobile sample', creator_name: 'Creator', video_url: '' } }
    }));
  });

  const editor = page.locator('#rebShortEditor');
  await expect(editor).toHaveClass(/open/);
  const fits = await page.evaluate(() => {
    const panel = document.querySelector('#rebShortEditor .reb-editor-panel').getBoundingClientRect();
    return panel.left >= 0 && panel.right <= innerWidth + 1 && panel.bottom <= innerHeight + 1 &&
      document.documentElement.scrollWidth <= innerWidth + 1;
  });
  expect(fits, 'editor should fit the mobile viewport without horizontal overflow').toBe(true);

  const fixtureBase64 = await page.evaluate(async () => {
    const canvas = document.createElement('canvas');
    canvas.width = 180; canvas.height = 320;
    const ctx = canvas.getContext('2d');
    const stream = canvas.captureStream(15);
    const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
    const stopped = new Promise(resolve => { recorder.onstop = resolve; });
    recorder.start();
    const started = performance.now();
    await new Promise(resolve => {
      const draw = now => {
        ctx.fillStyle = now - started < 600 ? '#175b9b' : '#16865c';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        if (now - started < 1200) requestAnimationFrame(draw);
        else resolve();
      };
      requestAnimationFrame(draw);
    });
    recorder.stop();
    await stopped;
    stream.getTracks().forEach(track => track.stop());
    const blob = new Blob(chunks, { type: 'video/webm' });
    const bytes = new Uint8Array(await blob.arrayBuffer());
    let binary = '';
    for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
    return btoa(binary);
  });

  await page.locator('#rebEditorVideoFile').setInputFiles({
    name: 'mobile-editor-fixture.webm',
    mimeType: 'video/webm',
    buffer: Buffer.from(fixtureBase64, 'base64')
  });
  await expect.poll(() => page.locator('#rebEditorVideo').evaluate(video => video.videoWidth)).toBeGreaterThan(0);
  await page.locator('#rebEditorFilter').selectOption('warm');
  await page.locator('#rebEditorText').fill('Mobile test text');
  await expect(page.locator('#rebEditorTextPreview')).toHaveText('Mobile test text');

  await page.locator('#rebEditorRender').click();
  await expect(page.locator('#rebEditorStatus')).toContainText('Edited video is ready', { timeout: 30000 });
  await expect(page.locator('#rebEditorPublish')).toBeEnabled();
});
