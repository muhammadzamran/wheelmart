/**
 * WheelMart — Vehicle card component.
 * Renders one vehicle as a card. All vehicle data is inserted with
 * textContent / DOM APIs (never innerHTML) — XSS-safe by construction.
 */

window.WM = window.WM || {};

WM.vehicleCard = (function () {
  'use strict';

  const utils = WM.utils;

  /**
   * Builds the media area: owner image when present, placeholder otherwise.
   * @param {Object} vehicle
   * @returns {HTMLElement}
   */
  function buildMedia(vehicle) {
    const media = utils.el('a', 'vehicle-card__media');
    media.href = `vehicle.html?id=${vehicle.id}`;
    media.setAttribute('aria-label', `View details for ${vehicle.title}`);

    // The API returns `cover_image`, resolved from the vehicle_images gallery
    // (the image flagged as cover, else the first by sort order). `image` is
    // the legacy single-image column, kept only for vehicles created before
    // the gallery existed — so it is a fallback, not the primary source.
    const coverPath = vehicle.cover_image || vehicle.image;

    if (coverPath) {
      const img = utils.el('img');
      img.src = WM.config.API_BASE + coverPath; // e.g. "/uploads/vehicles/xyz.jpg"
      img.alt = vehicle.title;
      img.loading = 'lazy';
      media.appendChild(img);
    } else {
      const placeholder = utils.el('div', 'media-placeholder');
      placeholder.innerHTML = utils.icon('car').replace('width="20" height="20"', 'width="46" height="46"');
      placeholder.appendChild(utils.el('span', '', 'Photo coming soon'));
      media.appendChild(placeholder);
    }

    if (vehicle.is_featured) {
      const badge = utils.el('span', 'badge badge--featured', 'Featured');
      badge.innerHTML = utils.icon('star') + 'Featured';
      media.appendChild(badge);
    }

    return media;
  }

  /** Builds one spec item (icon + label). */
  function buildSpec(iconName, text) {
    const li = utils.el('li');
    li.innerHTML = utils.icon(iconName);
    li.appendChild(document.createTextNode(text || '—'));
    return li;
  }

  /**
   * Creates a full vehicle card element.
   * @param {Object} vehicle - vehicle object from the API
   * @returns {HTMLElement}
   */
  function render(vehicle) {
    const card = utils.el('article', 'vehicle-card reveal');

    card.appendChild(buildMedia(vehicle));

    const body = utils.el('div', 'vehicle-card__body');

    // Top row: category chip + year
    const top = utils.el('div', 'vehicle-card__top');
    if (vehicle.category_name) {
      const chip = utils.el('span', 'chip', vehicle.category_name);
      top.appendChild(chip);
    }
    top.appendChild(utils.el('span', 'text-muted', String(vehicle.year)));
    body.appendChild(top);

    // Title
    const title = utils.el('h3', 'vehicle-card__title');
    const link = utils.el('a', '', vehicle.title);
    link.href = `vehicle.html?id=${vehicle.id}`;
    title.appendChild(link);
    body.appendChild(title);

    // Brand · model meta
    body.appendChild(utils.el('p', 'text-muted', `${vehicle.brand} · ${vehicle.model}`));

    // Specs row: fuel · transmission · mileage
    const specs = utils.el('ul', 'vehicle-card__specs');
    specs.append(
      buildSpec('fuel', vehicle.fuel),
      buildSpec('gearbox', vehicle.transmission),
      buildSpec('gauge', vehicle.mileage ? `${Number(vehicle.mileage).toLocaleString('en-PK')} km` : '')
    );
    body.appendChild(specs);

    // Footer: price on its own row, then the two actions side by side.
    const footer = utils.el('div', 'vehicle-card__footer');
    footer.appendChild(utils.el('span', 'price', utils.formatPKR(vehicle.price)));

    const actions = utils.el('div', 'vehicle-card__actions');

    const details = utils.el('a', 'btn btn--navy btn--sm', 'View Details');
    details.href = `vehicle.html?id=${vehicle.id}`;

    // "Send Us Message" opens the shared enquiry modal so the customer never
    // leaves the listing. The modal script is only present on public pages.
    const enquire = utils.el('button', 'btn btn--ghost btn--sm', 'Send Us Message');
    enquire.type = 'button';
    enquire.addEventListener('click', () => {
      if (WM.enquiryModal) {
        WM.enquiryModal.open({ id: vehicle.id, title: vehicle.title });
      } else {
        window.location.href = `vehicle.html?id=${vehicle.id}`;
      }
    });

    actions.append(details, enquire);
    footer.appendChild(actions);

    body.appendChild(footer);
    card.appendChild(body);
    return card;
  }

  /**
   * Renders a list of vehicles into a grid container.
   * @param {HTMLElement} container
   * @param {Array} vehicles
   */
  function renderGrid(container, vehicles) {
    container.innerHTML = '';
    container.classList.add('vehicle-grid');
    vehicles.forEach((vehicle) => container.appendChild(render(vehicle)));
    WM.ui.initReveals();
  }

  return { render, renderGrid };
})();
