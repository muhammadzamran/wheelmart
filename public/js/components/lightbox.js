/**
 * WheelMart — Image lightbox / zoom viewer.
 *
 * Shared by the admin image manager and the public vehicle gallery so the
 * zoom behaviour is written once.
 *
 * Supports:
 *   · full-screen overlay with previous / next navigation
 *   · zoom in / out buttons, mouse wheel (desktop) and pinch (mobile)
 *   · dragging the image while zoomed in
 *   · close button, ESC key, and clicking the backdrop
 *
 * Usage:  WM.lightbox.open(['/uploads/a.jpg', '/uploads/b.jpg'], 0);
 */

window.WM = window.WM || {};

WM.lightbox = (function () {
  'use strict';

  const MIN_ZOOM = 1;
  const MAX_ZOOM = 5;
  const ZOOM_STEP = 0.3;

  let images = [];
  let index = 0;
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;

  let overlay = null;
  let imgEl = null;
  let counterEl = null;

  // Drag state
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;

  // Pinch state
  let pinchStartDistance = 0;
  let pinchStartZoom = 1;

  /** Applies the current zoom/pan to the image element. */
  function applyTransform() {
    if (!imgEl) return;
    imgEl.style.transform =
      'translate(' + offsetX + 'px, ' + offsetY + 'px) scale(' + zoom + ')';
    imgEl.style.cursor = zoom > 1 ? 'grab' : 'default';
  }

  function setZoom(next) {
    zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next));
    // Recentre when fully zoomed out so the image never sits off-screen.
    if (zoom === 1) {
      offsetX = 0;
      offsetY = 0;
    }
    applyTransform();
  }

  function show(newIndex) {
    if (!images.length) return;
    // Wrap around at both ends.
    index = (newIndex + images.length) % images.length;
    imgEl.src = images[index];
    counterEl.textContent = (index + 1) + ' / ' + images.length;
    setZoom(1);
  }

  function close() {
    if (!overlay) return;
    document.removeEventListener('keydown', onKeydown);
    document.body.style.overflow = '';
    overlay.remove();
    overlay = null;
    imgEl = null;
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
    if (event.key === 'ArrowLeft') show(index - 1);
    if (event.key === 'ArrowRight') show(index + 1);
    if (event.key === '+' || event.key === '=') setZoom(zoom + ZOOM_STEP);
    if (event.key === '-') setZoom(zoom - ZOOM_STEP);
  }

  /** Builds a labelled control button. */
  function controlButton(label, title, onClick) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lightbox__btn';
    button.innerHTML = label;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.addEventListener('click', (event) => {
      event.stopPropagation();
      onClick();
    });
    return button;
  }

  function build() {
    overlay = document.createElement('div');
    overlay.className = 'lightbox';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-label', 'Image viewer');

    // ── Top bar: counter + zoom controls + close ──
    const bar = document.createElement('div');
    bar.className = 'lightbox__bar';

    counterEl = document.createElement('span');
    counterEl.className = 'lightbox__counter';

    const tools = document.createElement('div');
    tools.className = 'lightbox__tools';
    tools.append(
      controlButton('&minus;', 'Zoom out', () => setZoom(zoom - ZOOM_STEP)),
      controlButton('+', 'Zoom in', () => setZoom(zoom + ZOOM_STEP)),
      controlButton('&#8634;', 'Reset zoom', () => setZoom(1)),
      controlButton('&#10005;', 'Close viewer', close)
    );

    bar.append(counterEl, tools);

    // ── Stage: previous / image / next ──
    const stage = document.createElement('div');
    stage.className = 'lightbox__stage';

    const prev = controlButton('&#10094;', 'Previous image', () => show(index - 1));
    prev.classList.add('lightbox__nav', 'lightbox__nav--prev');

    const next = controlButton('&#10095;', 'Next image', () => show(index + 1));
    next.classList.add('lightbox__nav', 'lightbox__nav--next');

    imgEl = document.createElement('img');
    imgEl.className = 'lightbox__img';
    imgEl.alt = '';
    imgEl.draggable = false;

    stage.append(prev, imgEl, next);
    overlay.append(bar, stage);

    // ── Interactions ──

    // Backdrop click closes; clicks on the image itself must not.
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay || event.target === stage) close();
    });

    // Mouse wheel zoom (desktop).
    overlay.addEventListener('wheel', (event) => {
      event.preventDefault();
      setZoom(zoom + (event.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP));
    }, { passive: false });

    // Drag to pan while zoomed in.
    imgEl.addEventListener('mousedown', (event) => {
      if (zoom <= 1) return;
      event.preventDefault();
      dragging = true;
      dragStartX = event.clientX - offsetX;
      dragStartY = event.clientY - offsetY;
      imgEl.style.cursor = 'grabbing';
    });
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);

    // Touch: single-finger pan (zoomed) and two-finger pinch zoom.
    imgEl.addEventListener('touchstart', (event) => {
      if (event.touches.length === 2) {
        pinchStartDistance = touchDistance(event.touches);
        pinchStartZoom = zoom;
      } else if (event.touches.length === 1 && zoom > 1) {
        dragging = true;
        dragStartX = event.touches[0].clientX - offsetX;
        dragStartY = event.touches[0].clientY - offsetY;
      }
    }, { passive: true });

    imgEl.addEventListener('touchmove', (event) => {
      if (event.touches.length === 2 && pinchStartDistance) {
        event.preventDefault();
        const ratio = touchDistance(event.touches) / pinchStartDistance;
        setZoom(pinchStartZoom * ratio);
      } else if (dragging && event.touches.length === 1) {
        event.preventDefault();
        offsetX = event.touches[0].clientX - dragStartX;
        offsetY = event.touches[0].clientY - dragStartY;
        applyTransform();
      }
    }, { passive: false });

    imgEl.addEventListener('touchend', () => {
      dragging = false;
      pinchStartDistance = 0;
    });

    document.addEventListener('keydown', onKeydown);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';
  }

  function onMouseMove(event) {
    if (!dragging) return;
    offsetX = event.clientX - dragStartX;
    offsetY = event.clientY - dragStartY;
    applyTransform();
  }

  function onMouseUp() {
    if (!dragging) return;
    dragging = false;
    if (imgEl) imgEl.style.cursor = zoom > 1 ? 'grab' : 'default';
  }

  function touchDistance(touches) {
    const dx = touches[0].clientX - touches[1].clientX;
    const dy = touches[0].clientY - touches[1].clientY;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Opens the viewer.
   * @param {string[]} sources - image URLs
   * @param {number} [startIndex]
   */
  function open(sources, startIndex) {
    if (!sources || !sources.length) return;
    images = sources;
    close(); // never stack two overlays
    build();
    show(startIndex || 0);
  }

  return { open, close };
})();
