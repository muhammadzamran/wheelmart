/**
 * WheelMart — Premium loading screen.
 *
 * Injects a full-screen splash as early as possible, then removes it once the
 * page has finished loading (with a short minimum so it never flickers).
 *
 * Design notes:
 *  · The markup is created in JS rather than duplicated into every HTML file,
 *    so there is one source of truth and no risk of the pages drifting apart.
 *  · It is injected immediately (not on DOMContentLoaded) so it covers the
 *    page before any content paints.
 *  · A hard failsafe removes it even if `load` never fires — a broken image or
 *    third-party embed must never leave a visitor staring at the splash.
 */

(function () {
  'use strict';

  /** Shortest time the splash stays up, so it reads as intentional. */
  const MIN_VISIBLE_MS = 900;
  /** Absolute maximum — the splash is removed regardless after this. */
  const FAILSAFE_MS = 4000;
  /** Must match the CSS fade-out duration. */
  const FADE_MS = 450;

  // Never show the splash inside the admin panel — the owner loads those
  // pages constantly and a splash each time would be an obstacle.
  if (window.location.pathname.indexOf('/admin/') !== -1) return;

  const startedAt = Date.now();
  let removed = false;

  // Relative path: every public page sits in the same folder, and the admin
  // panel is excluded above. This also keeps the splash working when the site
  // is opened through a static server that is not rooted at /public.
  const logoSrc = 'assets/images/logo.png';

  const splash = document.createElement('div');
  splash.className = 'wm-splash';
  splash.setAttribute('role', 'status');
  splash.setAttribute('aria-live', 'polite');
  splash.setAttribute('aria-label', 'Loading WheelMart');

  splash.innerHTML =
    '<img class="wm-splash__logo" src="' + logoSrc + '" alt="WheelMart">'
    + '<div class="wm-splash__text">'
    + '<p class="wm-splash__name">Wheel<em>Mart</em></p>'
    + '<p class="wm-splash__tagline">Buy. Sell. Drive.</p>'
    + '</div>'
    + '<div class="wm-splash__bar" aria-hidden="true"><span></span></div>';

  /** Inserts the overlay as soon as <body> exists. */
  function mount() {
    if (!document.body) {
      window.requestAnimationFrame(mount);
      return;
    }
    document.body.appendChild(splash);
    document.documentElement.classList.add('wm-splash-lock');
    document.body.classList.add('wm-splash-lock');
  }

  function hide() {
    if (removed) return;
    removed = true;

    splash.classList.add('is-hidden');
    document.documentElement.classList.remove('wm-splash-lock');
    document.body.classList.remove('wm-splash-lock');

    // Remove from the DOM after the fade so it cannot trap focus or clicks.
    window.setTimeout(() => {
      if (splash.parentNode) splash.parentNode.removeChild(splash);
    }, FADE_MS);
  }

  /** Hides once loading is done, respecting the minimum visible time. */
  function scheduleHide() {
    const elapsed = Date.now() - startedAt;
    window.setTimeout(hide, Math.max(0, MIN_VISIBLE_MS - elapsed));
  }

  mount();

  if (document.readyState === 'complete') {
    scheduleHide();
  } else {
    window.addEventListener('load', scheduleHide);
  }

  // Failsafe: a stalled asset must never strand the visitor behind the splash.
  window.setTimeout(hide, FAILSAFE_MS);

  // Restoring a page from the back/forward cache fires pageshow, not load.
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) hide();
  });
})();
