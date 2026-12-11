/* Hide home chrome while scrolling up; restore it as soon as scrolling down. */
(() => {
  'use strict';
  const body = document.body;
  if (!body || body.dataset.rebScrollDirectionReady === 'true') return;
  body.dataset.rebScrollDirectionReady = 'true';

  const HIDE_AFTER = 12;
  const SHOW_AFTER = 8;
  let lastY = Math.max(0, window.scrollY || window.pageYOffset || 0);
  let ticking = false;

  const isOverlayOpen = () =>
    body.classList.contains('upload-modal-open') ||
    body.classList.contains('upload-category-open') ||
    body.classList.contains('detail-open') ||
    body.classList.contains('shorts-open');

  const update = () => {
    const currentY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    const delta = currentY - lastY;

    if (currentY <= 4) {
      body.classList.remove('reb-scroll-chrome-hidden');
    } else if (!isOverlayOpen()) {
      if (delta <= -HIDE_AFTER) {
        body.classList.add('reb-scroll-chrome-hidden');
      } else if (delta >= SHOW_AFTER) {
        body.classList.remove('reb-scroll-chrome-hidden');
      }
    }

    lastY = currentY;
    ticking = false;
  };

  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(update);
  }, { passive: true });

  window.addEventListener('pageshow', () => {
    lastY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    if (lastY <= 4) body.classList.remove('reb-scroll-chrome-hidden');
  });
})();
