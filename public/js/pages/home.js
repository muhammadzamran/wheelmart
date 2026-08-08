/**
 * WheelMart — Home page behavior.
 * Loads featured vehicles and category chips from the API and wires the
 * quick-search bar (redirects to vehicles.html with query params).
 */

(function () {
  'use strict';

  const utils = WM.utils;

  /* ── Quick search ────────────────────────────────────────── */

  function initQuickSearch() {
    const form = document.getElementById('quickSearchForm');
    const categorySelect = document.getElementById('quickSearchCategory');
    if (!form) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const search = form.querySelector('[name="search"]').value.trim();
      const category = categorySelect ? categorySelect.value : '';

      const params = new URLSearchParams();
      if (search) params.set('search', search);
      if (category) params.set('category', category);
      window.location.href = 'vehicles.html' + (params.toString() ? '?' + params : '');
    });
  }

  /* ── Browse by Type ───────────────────────────────────────── */

  /**
   * Maps each seeded category slug to the display label and icon requested
   * for the "Browse by Type" cards. Any category returned by the API that
   * isn't in this map (e.g. a new one added later via Admin) still renders
   * fine — it just falls back to its own API name and a generic car icon,
   * so this section never breaks as the catalog grows.
   */
  const CATEGORY_DISPLAY_MAP = {
    suv: {
      label: 'SUVs',
      icon: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 16.5V11l2-4.5A2 2 0 0 1 7.8 5.3h8.4A2 2 0 0 1 18 6.5L20 11v5.5"/><path d="M4 16.5h16M4 16.5v2a1 1 0 0 0 1 1h1.2M20 16.5v2a1 1 0 0 0-1 1h-1.2"/><circle cx="7.5" cy="17.5" r="1.8"/><circle cx="16.5" cy="17.5" r="1.8"/><path d="M8 8.5h8"/></svg>'
    },
    sedan: {
      label: 'Sedans',
      icon: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11"/><path d="M3.5 11h17a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H20"/><path d="M3.5 11a1 1 0 0 0-1 1v4.5a1 1 0 0 0 1 1H4"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>'
    },
    hatchback: {
      label: 'Hatchbacks',
      icon: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12l2.2-4.8A2 2 0 0 1 8 6h6l4 5"/><path d="M2.5 12h19v3.5a1 1 0 0 1-1 1H3.5a1 1 0 0 1-1-1V12z"/><circle cx="7" cy="16.5" r="1.8"/><circle cx="17" cy="16.5" r="1.8"/></svg>'
    },
    bikes: {
      label: 'Motor Bikes',
      icon: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="17" r="3"/><circle cx="18.5" cy="17" r="3"/><path d="M5.5 17l3.5-8h4l4 8"/><path d="M9 9h5.5M14.5 9l2 3.5"/><path d="M12 9V6h2"/></svg>'
    },
    bicycles: {
      label: 'Bicycles',
      icon: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="5.5" cy="17" r="3.2"/><circle cx="18.5" cy="17" r="3.2"/><path d="M5.5 17l4.5-9h4l4.5 9"/><path d="M8 8h4M14 8l2 3"/><path d="M10 8l1.5 9"/></svg>'
    },
    pickup: {
      label: 'Pickup Trucks',
      icon: '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 16.5V11l1.8-4.3A2 2 0 0 1 6.1 5.5H11v6h2.5l3-5.2a1.5 1.5 0 0 1 1.3-.8h.5a1.7 1.7 0 0 1 1.7 1.7v5.3"/><path d="M2.5 16.5h19M2.5 16.5v-2.3a1 1 0 0 1 1-1H11"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17.5" cy="17.5" r="1.8"/></svg>'
    }
  };

  /** Generic fallback icon for any category not in CATEGORY_DISPLAY_MAP. */
  const CATEGORY_FALLBACK_ICON =
    '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11"/><path d="M3.5 11h17a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H20"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>';

  async function loadCategories() {
    const container = document.getElementById('categoryGrid');
    if (!container) return;

    try {
      const response = await WM.api.get('/api/categories');
      const categories = response.data || [];

      // Populate the quick-search category select as well (unchanged).
      const quickSelect = document.getElementById('quickSearchCategory');
      if (quickSelect) {
        categories.forEach((category) => {
          const option = document.createElement('option');
          option.value = category.id;
          option.textContent = category.name;
          quickSelect.appendChild(option);
        });
      }

      if (!categories.length) {
        container.innerHTML = '';
        container.appendChild(utils.el('p', 'text-muted', 'Categories will appear here soon.'));
        return;
      }

      container.innerHTML = '';
      categories.forEach((category) => {
        const display = CATEGORY_DISPLAY_MAP[category.slug] || {
          label: category.name,
          icon: CATEGORY_FALLBACK_ICON
        };

        const card = utils.el('a', 'category-card reveal');
        card.href = `vehicles.html?category=${category.id}`;

        const iconWrap = utils.el('span', 'category-card__icon');
        iconWrap.innerHTML = display.icon;
        iconWrap.setAttribute('aria-hidden', 'true');

        const label = utils.el('span', 'category-card__label', display.label);

        card.append(iconWrap, label);
        container.appendChild(card);
      });

      WM.ui.initReveals();
    } catch (error) {
      container.innerHTML = '';
      container.appendChild(utils.el('p', 'text-muted', 'Categories are unavailable right now.'));
    }
  }

  /* ── Featured vehicles ───────────────────────────────────── */

  async function loadFeatured() {
    const container = document.getElementById('featuredGrid');
    if (!container) return;

    WM.ui.showLoading(container, 'Loading featured vehicles…');

    try {
      const response = await WM.api.get('/api/vehicles/featured');
      const vehicles = response.data || [];

      if (!vehicles.length) {
        WM.ui.showEmpty(container, {
          icon: 'car',
          title: 'No featured vehicles yet',
          text: 'Check back soon — new arrivals are added regularly.',
          actionText: 'Browse all vehicles',
          onAction: () => (window.location.href = 'vehicles.html')
        });
        return;
      }

      WM.vehicleCard.renderGrid(container, vehicles);
    } catch (error) {
      WM.ui.showError(container, {
        text: 'Featured vehicles could not be loaded right now.',
        onRetry: loadFeatured
      });
    }
  }

  /* ── Testimonials (owner-provided content) ───────────────── */

  // Testimonials are loaded from the database (GET /api/testimonials) so the
  // admin can add, edit, reorder and delete them from the admin panel.
  let TESTIMONIALS = [];


  /** Build the "AK" style initials used for the testimonial avatar. */
  function initialsFor(name) {
    return name
      .split(' ')
      .filter(Boolean)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }

  /** Builds a single testimonial card element (visuals unchanged). */
  function buildTestimonialCard(name, quote, role, rating) {
      const starCount = Math.min(5, Math.max(1, Number(rating) || 5));
      const card = utils.el('article', 'testimonial-card');

      const head = utils.el('div', 'testimonial-card__head');
      const quoteIcon = utils.el('span', 'testimonial-card__quote-icon');
      quoteIcon.innerHTML = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.5 6C6.5 7.6 5 10 5 12.8c0 2.3 1.4 3.7 3.2 3.7 1.6 0 2.8-1.2 2.8-2.8 0-1.5-1-2.6-2.4-2.7.3-1.6 1.6-3.1 3.4-4l-2.5-1zm9 0C15.5 7.6 14 10 14 12.8c0 2.3 1.4 3.7 3.2 3.7 1.6 0 2.8-1.2 2.8-2.8 0-1.5-1-2.6-2.4-2.7.3-1.6 1.6-3.1 3.4-4l-2.5-1z"/></svg>';

      const stars = utils.el('div', 'stars');
      stars.setAttribute('aria-label', `Rated ${starCount} out of 5`);
      for (let i = 0; i < starCount; i += 1) {
        stars.insertAdjacentHTML('beforeend',
          '<svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5L2.5 9.4l6.6-.9z"/></svg>');
      }
      head.append(quoteIcon, stars);

      const blockquote = utils.el('blockquote', '', quote);

      const footer = utils.el('div', 'testimonial-card__footer');
      const avatar = utils.el('span', 'testimonial-avatar', initialsFor(name));
      avatar.setAttribute('aria-hidden', 'true');
      const nameWrap = utils.el('div');
      const nameEl = utils.el('p', 't-name', name);
      const roleEl = utils.el('span', 't-role', role || 'Verified Buyer');
      nameEl.appendChild(roleEl);
      nameWrap.appendChild(nameEl);
      footer.append(avatar, nameWrap);

      card.append(head, blockquote, footer);
      return card;
  }

  /**
   * Dependency-free testimonial slider.
   *
   * Slides are laid out in a flex track; moving between "pages" is just a
   * translateX() on that track. Slides-per-view is read back from the CSS
   * breakpoints (via the rendered slide width) rather than duplicated in JS,
   * so the two never drift apart.
   *
   * Features: prev/next, pagination dots, autoplay, pause on hover/focus,
   * touch swipe, keyboard arrows, and respect for reduced-motion.
   */
  async function initTestimonialSlider() {
    const slider = document.getElementById('testimonialSlider');
    const track = document.getElementById('testimonialTrack');
    const dotsWrap = document.getElementById('testimonialDots');
    if (!slider || !track) return;

    try {
      const response = await WM.api.get('/api/testimonials');
      TESTIMONIALS = (response.data || []).map((row) => [
        row.author_name,
        row.quote,
        row.author_role || 'Verified Buyer',
        Number(row.rating) || 5
      ]);
    } catch (error) {
      TESTIMONIALS = [];
    }

    // Nothing published yet: hide the whole section rather than showing an
    // empty slider with dead arrows.
    if (!TESTIMONIALS.length) {
      const section = slider.closest('section');
      if (section) section.hidden = true;
      return;
    }

    const AUTOPLAY_MS = 5000;
    const prevButton = slider.querySelector('.testimonial-nav--prev');
    const nextButton = slider.querySelector('.testimonial-nav--next');

    // ── Build slides ───────────────────────────────────────────
    track.innerHTML = '';
    TESTIMONIALS.forEach(([name, quote, role, rating]) => {
      const slide = utils.el('div', 'testimonial-track__slide');
      slide.appendChild(buildTestimonialCard(name, quote, role, rating));
      track.appendChild(slide);
    });
    const slides = Array.from(track.children);

    let index = 0;
    let pageCount = slides.length;
    let autoplayId = null;

    /** How many slides fit in the viewport at the current breakpoint. */
    function slidesPerView() {
      const slideWidth = slides[0].getBoundingClientRect().width;
      if (!slideWidth) return 1;
      const viewportWidth = track.parentElement.getBoundingClientRect().width;
      return Math.max(1, Math.round(viewportWidth / slideWidth));
    }

    /** Rebuilds the pagination dots for the current page count. */
    function renderDots() {
      if (!dotsWrap) return;
      dotsWrap.innerHTML = '';
      for (let i = 0; i < pageCount; i += 1) {
        const dot = utils.el('button');
        dot.type = 'button';
        dot.setAttribute('role', 'tab');
        dot.setAttribute('aria-label', `Go to testimonial ${i + 1}`);
        dot.addEventListener('click', () => {
          goTo(i);
          restartAutoplay();
        });
        dotsWrap.appendChild(dot);
      }
    }

    /** Moves the track and syncs dot/arrow state. */
    function goTo(next) {
      const maxIndex = Math.max(0, pageCount - 1);
      index = Math.min(Math.max(next, 0), maxIndex);
      track.style.transform = `translateX(-${index * (100 / slidesPerView())}%)`;

      if (dotsWrap) {
        Array.from(dotsWrap.children).forEach((dot, i) => {
          const active = i === index;
          dot.classList.toggle('is-active', active);
          dot.setAttribute('aria-selected', String(active));
        });
      }

      // Slides scrolled out of view shouldn't be focus/screen-reader targets.
      const perView = slidesPerView();
      slides.forEach((slide, i) => {
        const visible = i >= index && i < index + perView;
        slide.setAttribute('aria-hidden', String(!visible));
      });
    }

    function next() { goTo(index + 1 > pageCount - 1 ? 0 : index + 1); }
    function prev() { goTo(index - 1 < 0 ? pageCount - 1 : index - 1); }

    /** Recalculates pages on resize/orientation change. */
    function layout() {
      const perView = slidesPerView();
      pageCount = Math.max(1, slides.length - perView + 1);
      renderDots();
      goTo(Math.min(index, pageCount - 1));
    }

    // ── Autoplay (paused on hover/focus, off for reduced motion) ──
    const prefersReducedMotion =
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function startAutoplay() {
      if (prefersReducedMotion || autoplayId) return;
      autoplayId = window.setInterval(next, AUTOPLAY_MS);
    }
    function stopAutoplay() {
      window.clearInterval(autoplayId);
      autoplayId = null;
    }
    function restartAutoplay() {
      stopAutoplay();
      startAutoplay();
    }

    slider.addEventListener('mouseenter', stopAutoplay);
    slider.addEventListener('mouseleave', startAutoplay);
    slider.addEventListener('focusin', stopAutoplay);
    slider.addEventListener('focusout', startAutoplay);
    // Don't animate in a background tab.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) stopAutoplay();
      else startAutoplay();
    });

    // ── Controls ────────────────────────────────────────────────
    if (prevButton) prevButton.addEventListener('click', () => { prev(); restartAutoplay(); });
    if (nextButton) nextButton.addEventListener('click', () => { next(); restartAutoplay(); });

    slider.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') { prev(); restartAutoplay(); }
      if (event.key === 'ArrowRight') { next(); restartAutoplay(); }
    });

    // ── Touch swipe ─────────────────────────────────────────────
    const SWIPE_THRESHOLD = 45;
    let touchStartX = 0;
    let touchStartY = 0;
    let swiping = false;

    track.addEventListener('touchstart', (event) => {
      touchStartX = event.touches[0].clientX;
      touchStartY = event.touches[0].clientY;
      swiping = true;
      stopAutoplay();
    }, { passive: true });

    track.addEventListener('touchend', (event) => {
      if (!swiping) return;
      swiping = false;

      const deltaX = event.changedTouches[0].clientX - touchStartX;
      const deltaY = event.changedTouches[0].clientY - touchStartY;

      // Only treat it as a swipe if it was mostly horizontal, so vertical
      // page scrolling still feels natural.
      if (Math.abs(deltaX) > SWIPE_THRESHOLD && Math.abs(deltaX) > Math.abs(deltaY)) {
        if (deltaX < 0) next();
        else prev();
      }
      startAutoplay();
    }, { passive: true });

    // ── Init ────────────────────────────────────────────────────
    layout();
    startAutoplay();

    let resizeTimer = null;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(layout, 150);
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    initQuickSearch();
    loadCategories();
    loadFeatured();
    initTestimonialSlider();
  });
})();
