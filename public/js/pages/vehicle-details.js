/**
 * WheelMart — Vehicle details page.
 *
 * Reads ?id= from the URL and renders:
 *   · image gallery (main + thumbnails, prev/next, swipe, zoom via lightbox)
 *   · specification grid with icons — only fields that are filled in
 *   · About this Vehicle + Features
 *   · the WheelMart Inspection Report
 */

(function () {
  'use strict';

  const utils = WM.utils;

  /** Inline spec icons, drawn to match the existing WheelMart icon set. */
  const ICONS = {
    year: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/></svg>',
    engine: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9h3l2-2h4l2 2h1.5a1.5 1.5 0 0 1 1.5 1.5V13h1.5a1 1 0 0 1 1 1v2"/><path d="M3 9v8h13.5a1.5 1.5 0 0 0 1.5-1.5V13"/><path d="M8 6h4"/></svg>',
    fuel: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v15"/><path d="M3 21h12"/><path d="M14 10h2a2 2 0 0 1 2 2v4.5a1.5 1.5 0 0 0 3 0V9l-3-3"/><path d="M6 8h6"/></svg>',
    transmission: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="5" r="2"/><circle cx="18" cy="5" r="2"/><circle cx="6" cy="19" r="2"/><path d="M6 7v10"/><path d="M18 7v5a2 2 0 0 1-2 2H6"/><path d="M12 5v9"/></svg>',
    mileage: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.5 14.5A8.5 8.5 0 1 0 3.5 14.5"/><path d="M12 14l3.5-3.5"/><circle cx="12" cy="14" r="1.2"/><path d="M2.5 18h19"/></svg>',
    location: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.5 7-11a7 7 0 1 0-14 0c0 5.5 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>',
    registration: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="8" cy="12" r="2.2"/><path d="M13 10h5M13 14h5"/></svg>',
    color: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18c1.4 0 2.2-.9 2.2-2 0-1.2-1-1.7-1-2.7 0-.8.7-1.3 1.6-1.3H17a4 4 0 0 0 4-4c0-4.4-4-8-9-8z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7.5" r="1"/><circle cx="15" cy="8.5" r="1"/></svg>',
    body: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11l1.6-4.2A2 2 0 0 1 8.5 5.5h7a2 2 0 0 1 1.9 1.3L19 11"/><path d="M3.5 11h17a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H20"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/></svg>',
    assembly: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21V10l6-3v3l6-3v4l6-3v13z"/><path d="M8 21v-4h4v4"/></svg>',
    price: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.8 2.8 0 0 0-2.5-1.4c-1.5 0-2.6.9-2.6 2.1 0 2.9 5.4 1.6 5.4 4.5 0 1.3-1.2 2.2-2.8 2.2A3 3 0 0 1 9.4 15"/><path d="M12 6v12"/></svg>',
    capacity: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>'
  };

  /** Inspection category icons, keyed by the database column name. */
  const INSPECTION_ICONS = {
    exterior_body: ICONS.body,
    engine_transmission: ICONS.engine,
    suspension_steering: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="2.6"/><path d="M12 3.5v6M4.6 16l5.2-3M19.4 16l-5.2-3"/></svg>',
    interior: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 20v-3a4 4 0 0 1 1.2-2.9L9 12V6a2.5 2.5 0 0 1 5 0v7h2.5A3.5 3.5 0 0 1 20 16.5V20"/><path d="M5 20h15"/></svg>',
    ac_heater: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5v19M3.3 7.2l17.4 9.6M20.7 7.2L3.3 16.8"/></svg>'
  };

  /* ── Gallery state ────────────────────────────────────────── */

  let galleryImages = [];
  let galleryIndex = 0;

  function showGalleryImage(index) {
    if (!galleryImages.length) return;
    galleryIndex = (index + galleryImages.length) % galleryImages.length;

    const main = document.getElementById('galleryMain');
    const img = main.querySelector('.gallery__img');
    if (img) img.src = galleryImages[galleryIndex];

    document.getElementById('galleryCounter').textContent =
      (galleryIndex + 1) + ' / ' + galleryImages.length;

    Array.from(document.getElementById('galleryThumbs').children).forEach((thumb, i) => {
      thumb.classList.toggle('is-active', i === galleryIndex);
      thumb.setAttribute('aria-current', i === galleryIndex ? 'true' : 'false');
    });
  }

  /** Builds the gallery, or a placeholder when a vehicle has no photos. */
  function renderGallery(vehicle) {
    const main = document.getElementById('galleryMain');
    const thumbs = document.getElementById('galleryThumbs');

    // Prefer the multi-image gallery; fall back to the legacy single image.
    const sources = (vehicle.images && vehicle.images.length)
      ? vehicle.images.map((i) => WM.config.API_BASE + i.image_path)
      : (vehicle.image ? [WM.config.API_BASE + vehicle.image] : []);

    galleryImages = sources;

    if (!sources.length) {
      const placeholder = utils.el('div', 'media-placeholder');
      placeholder.innerHTML = utils.icon('car').replace('width="20" height="20"', 'width="64" height="64"');
      placeholder.appendChild(utils.el('span', '', 'Photo coming soon'));
      main.appendChild(placeholder);
      document.getElementById('galleryPrev').hidden = true;
      document.getElementById('galleryNext').hidden = true;
      document.getElementById('galleryCounter').hidden = true;
      return;
    }

    const img = utils.el('img', 'gallery__img');
    img.src = sources[0];
    img.alt = vehicle.title;
    img.addEventListener('click', () => WM.lightbox.open(galleryImages, galleryIndex));
    main.insertBefore(img, main.firstChild);

    if (vehicle.is_featured) {
      main.appendChild(utils.el('span', 'badge badge--featured', 'Featured'));
    }

    // Single image: hide the navigation entirely rather than showing dead arrows.
    const multiple = sources.length > 1;
    document.getElementById('galleryPrev').hidden = !multiple;
    document.getElementById('galleryNext').hidden = !multiple;
    document.getElementById('galleryCounter').hidden = !multiple;

    if (multiple) {
      sources.forEach((src, index) => {
        const thumb = utils.el('button', 'gallery__thumb');
        thumb.type = 'button';
        thumb.setAttribute('aria-label', 'Show image ' + (index + 1));
        const thumbImg = utils.el('img');
        thumbImg.src = src;
        thumbImg.alt = '';
        thumbImg.loading = 'lazy';
        thumb.appendChild(thumbImg);
        thumb.addEventListener('click', () => showGalleryImage(index));
        thumbs.appendChild(thumb);
      });

      document.getElementById('galleryPrev')
        .addEventListener('click', () => showGalleryImage(galleryIndex - 1));
      document.getElementById('galleryNext')
        .addEventListener('click', () => showGalleryImage(galleryIndex + 1));

      // Horizontal swipe on the main image (mobile).
      let startX = 0;
      let startY = 0;
      main.addEventListener('touchstart', (event) => {
        startX = event.touches[0].clientX;
        startY = event.touches[0].clientY;
      }, { passive: true });
      main.addEventListener('touchend', (event) => {
        const dx = event.changedTouches[0].clientX - startX;
        const dy = event.changedTouches[0].clientY - startY;
        // Only treat mostly-horizontal gestures as swipes so vertical
        // page scrolling still works normally.
        if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
          showGalleryImage(dx < 0 ? galleryIndex + 1 : galleryIndex - 1);
        }
      }, { passive: true });
    }

    showGalleryImage(0);
  }

  /* ── Specifications ───────────────────────────────────────── */

  /** Builds one spec tile. */
  function specTile(icon, label, value) {
    const tile = utils.el('div', 'spec-tile');
    const iconWrap = utils.el('span', 'spec-tile__icon');
    iconWrap.innerHTML = icon;

    const body = utils.el('div');
    body.append(
      utils.el('div', 'spec-label', label),
      utils.el('div', 'spec-value', value)
    );

    tile.append(iconWrap, body);
    return tile;
  }

  function renderSpecs(vehicle) {
    const grid = document.getElementById('specGrid');
    grid.innerHTML = '';

    const location = [vehicle.city || vehicle.city_location, vehicle.country]
      .filter(Boolean)
      .join(', ');

    // [icon, label, value] — entries with an empty value are skipped, so the
    // grid only ever shows information the admin actually provided.
    const rows = [
      [ICONS.year, 'Model Year', vehicle.year],
      [ICONS.capacity, 'Engine Capacity', vehicle.engine_capacity_cc ? vehicle.engine_capacity_cc + ' cc' : ''],
      [ICONS.engine, 'Engine', vehicle.engine],
      [ICONS.fuel, 'Fuel Type', vehicle.fuel],
      [ICONS.transmission, 'Transmission', vehicle.transmission],
      [ICONS.mileage, 'Driven', vehicle.mileage ? Number(vehicle.mileage).toLocaleString('en-PK') + ' km' : ''],
      [ICONS.location, 'Location', location],
      [ICONS.registration, 'Registration Year', vehicle.registration_year],
      [ICONS.registration, 'Registered In', vehicle.registered_in || vehicle.registration_city],
      [ICONS.color, 'Colour', vehicle.color],
      [ICONS.body, 'Body Type', vehicle.body_type],
      [ICONS.assembly, 'Assembly', vehicle.assembly_type],
      [ICONS.price, 'Price', utils.formatPKR(vehicle.price)]
    ];

    rows.forEach((row) => {
      const value = row[2];
      if (value === null || value === undefined || String(value).trim() === '') return;
      grid.appendChild(specTile(row[0], row[1], String(value)));
    });
  }

  /* ── About / features / inspection ────────────────────────── */

  function renderAbout(vehicle) {
    // Prefer the long "About this Vehicle" text, falling back to the short
    // description so older vehicles still show something.
    const text = (vehicle.about_vehicle && vehicle.about_vehicle.trim())
      || (vehicle.description && vehicle.description.trim())
      || '';
    if (!text) return;

    const block = document.getElementById('aboutBlock');
    const target = document.getElementById('detailsAbout');

    // Preserve the admin's paragraph breaks without injecting raw HTML.
    text.split(/\n{2,}/).forEach((paragraph) => {
      const p = utils.el('p', '', paragraph.trim());
      target.appendChild(p);
    });
    block.hidden = false;
  }

  function renderFeatures(vehicle) {
    if (!vehicle.features || !vehicle.features.trim()) return;

    const list = document.getElementById('featureTags');
    vehicle.features
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .forEach((feature) => {
        const item = utils.el('li', 'feature-tag');
        item.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6L9 17l-5-5"/></svg>';
        item.appendChild(document.createTextNode(feature));
        list.appendChild(item);
      });

    document.getElementById('featuresBlock').hidden = false;
  }

  function renderInspection(report) {
    // No inspection recorded: hide the section rather than showing zeros.
    if (!report || !report.categories || !report.categories.length) return;

    document.getElementById('inspectionOverall').textContent =
      report.overallOutOfTen.toFixed(1) + '/10';
    document.getElementById('inspectionOverallBar').style.width = report.overallPercent + '%';

    const list = document.getElementById('inspectionList');
    report.categories.forEach((category) => {
      const row = utils.el('div', 'inspection-item');

      const head = utils.el('div', 'inspection-item__head');
      const labelWrap = utils.el('span', 'inspection-item__label');
      const icon = utils.el('span', 'inspection-item__icon');
      icon.innerHTML = INSPECTION_ICONS[category.key] || '';
      labelWrap.append(icon, document.createTextNode(category.label));

      head.append(labelWrap, utils.el('span', 'inspection-item__score', category.score + '%'));

      const barOuter = utils.el('div', 'inspection-item__bar-outer');
      const barInner = utils.el('div', 'inspection-item__bar-inner');
      barInner.style.width = category.score + '%';
      barOuter.appendChild(barInner);

      row.append(head, barOuter);
      list.appendChild(row);
    });

    document.getElementById('inspectionBlock').hidden = false;
  }

  /* ── Page render ──────────────────────────────────────────── */

  function renderVehicle(vehicle) {
    document.getElementById('vehicleLoading').remove();
    document.getElementById('vehicleLayout').hidden = false;

    renderGallery(vehicle);

    if (vehicle.category_name) {
      document.getElementById('detailsCategory').textContent = vehicle.category_name;
    } else {
      document.getElementById('detailsCategory').remove();
    }

    document.getElementById('detailsTitle').textContent = vehicle.title;
    document.getElementById('detailsSub').textContent =
      vehicle.brand + ' \u00b7 ' + vehicle.model + ' \u00b7 ' + vehicle.year;
    document.getElementById('detailsPrice').textContent = utils.formatPKR(vehicle.price);

    const statusEl = document.getElementById('detailsStatus');
    const isSold = String(vehicle.status).toLowerCase() === 'sold';
    statusEl.textContent = isSold ? 'Sold Out' : 'Available';
    statusEl.className = 'badge ' + (isSold ? 'badge--muted' : 'badge--success');

    renderSpecs(vehicle);
    renderAbout(vehicle);
    renderFeatures(vehicle);
    renderInspection(vehicle.inspectionReport);

    document.getElementById('enquireBtn').addEventListener('click', () => {
      WM.enquiryModal.open({ id: vehicle.id, title: vehicle.title });
    });
  }

  function renderNotFound() {
    document.getElementById('vehicleLoading').remove();
    document.getElementById('vehicleNotFound').hidden = false;
  }

  async function init() {
    const id = utils.getQueryParam('id');
    if (!id) {
      renderNotFound();
      return;
    }

    try {
      const response = await WM.api.get('/api/vehicles/' + encodeURIComponent(id));
      if (!response || !response.data) {
        renderNotFound();
        return;
      }
      renderVehicle(response.data);
      document.title = response.data.title + ' — WheelMart';
    } catch (error) {
      if (error.status === 404) {
        renderNotFound();
      } else {
        WM.ui.showError(document.getElementById('vehicleLoading'), {
          text: 'This vehicle could not be loaded right now.',
          onRetry: () => window.location.reload()
        });
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
