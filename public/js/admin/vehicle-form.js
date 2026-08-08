/**
 * WheelMart — Admin vehicle create/edit form.
 *
 * Handles in one screen:
 *   · basic details + availability (Available / Sold Out)
 *   · full specifications
 *   · short description + "About this Vehicle"
 *   · multiple image upload with preview, reorder, cover choice and delete
 *   · the WheelMart Inspection Report scores (overall rating auto-calculates)
 *
 * Client validation mirrors the server schema in src/routes/admin.routes.js.
 */

(function () {
  'use strict';

  const utils = WM.utils;
  const editId = parseInt(utils.getQueryParam('id'), 10) || null;

  /** Inspection categories — keys match the vehicle_inspections columns. */
  const INSPECTION_CATEGORIES = [
    ['exterior_body', 'Exterior & Body'],
    ['engine_transmission', 'Engine / Transmission / Clutch'],
    ['suspension_steering', 'Suspension / Steering'],
    ['interior', 'Interior'],
    ['ac_heater', 'AC / Heater']
  ];

  const MAX_IMAGES = 10;
  const MAX_FILE_SIZE = 5 * 1024 * 1024;

  /** Images already saved on the server (only present when editing). */
  let savedImages = [];
  /** Files chosen but not yet uploaded. */
  let pendingFiles = [];

  /* ── Select helpers ───────────────────────────────────────── */

  function fillSelect(id, options) {
    const select = document.getElementById(id);
    options.forEach(([value, label]) => {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      select.appendChild(option);
    });
  }

  async function fillCategories(selected) {
    const select = document.getElementById('categoryId');
    try {
      const response = await WM.api.get('/api/categories');
      (response.data || []).forEach((category) => {
        const option = document.createElement('option');
        option.value = category.id;
        option.textContent = category.name;
        select.appendChild(option);
      });
      if (selected) select.value = String(selected);
    } catch (error) {
      WM.ui.toast('Categories could not be loaded.', 'warning');
    }
  }

  /* ── Location picker (country → state / city) ─────────────── */

  const OTHER = '__other__';

  /**
   * Fills a select with options plus an "Other…" entry, and wires the paired
   * free-text input so any city/state in the world can still be entered.
   * @param {string} selectId
   * @param {string} customId - the text input revealed by "Other…"
   * @param {string[]} options
   * @param {string} current - value to preselect
   * @param {string} placeholder
   */
  function fillLocationSelect(selectId, customId, options, current, placeholder) {
    const select = document.getElementById(selectId);
    const custom = document.getElementById(customId);
    select.innerHTML = '';

    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = placeholder;
    select.appendChild(blank);

    options.forEach((name) => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      select.appendChild(option);
    });

    const other = document.createElement('option');
    other.value = OTHER;
    other.textContent = 'Other…';
    select.appendChild(other);

    // Preselect: use the list when the value matches, otherwise fall back to
    // the custom input so previously-typed values survive an edit.
    if (current && options.indexOf(current) !== -1) {
      select.value = current;
      custom.hidden = true;
      custom.value = '';
    } else if (current) {
      select.value = OTHER;
      custom.hidden = false;
      custom.value = current;
    } else {
      select.value = '';
      custom.hidden = true;
      custom.value = '';
    }
  }

  /** Reads a location value from either the select or its custom input. */
  function readLocationValue(selectId, customId) {
    const select = document.getElementById(selectId);
    const custom = document.getElementById(customId);
    return select.value === OTHER ? custom.value.trim() : select.value;
  }

  function bindLocationToggle(selectId, customId) {
    const select = document.getElementById(selectId);
    const custom = document.getElementById(customId);
    select.addEventListener('change', () => {
      const isOther = select.value === OTHER;
      custom.hidden = !isOther;
      if (isOther) custom.focus();
      else custom.value = '';
    });
  }

  /** Repopulates the city and province lists for the chosen country. */
  function refreshLocationLists(country, currentCity, currentState) {
    fillLocationSelect(
      'citySelect', 'cityCustom',
      WM.locations.citiesFor(country), currentCity || '', '— Select a city —'
    );
    fillLocationSelect(
      'registeredInSelect', 'registeredInCustom',
      WM.locations.statesFor(country), currentState || '', '— Select a province / state —'
    );
  }

  function initLocationControls() {
    const countrySelect = document.getElementById('country');
    countrySelect.innerHTML = '';

    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = '— Select a country —';
    countrySelect.appendChild(blank);

    WM.locations.countries().forEach((name) => {
      const option = document.createElement('option');
      option.value = name;
      option.textContent = name;
      countrySelect.appendChild(option);
    });

    // Changing country resets the dependent lists.
    countrySelect.addEventListener('change', () => {
      refreshLocationLists(countrySelect.value, '', '');
    });

    bindLocationToggle('citySelect', 'cityCustom');
    bindLocationToggle('registeredInSelect', 'registeredInCustom');
    refreshLocationLists('', '', '');
  }

  /* ── Inspection report editor ─────────────────────────────── */

  function buildInspectionFields() {
    const wrap = document.getElementById('inspectionFields');
    wrap.innerHTML = '';

    INSPECTION_CATEGORIES.forEach(([key, label]) => {
      const row = utils.el('div', 'inspection-row');

      const head = utils.el('div', 'inspection-row__head');
      const labelEl = utils.el('label', 'inspection-row__label', label);
      labelEl.setAttribute('for', key);
      const valueEl = utils.el('span', 'inspection-row__value', '0%');
      valueEl.id = key + 'Value';
      head.append(labelEl, valueEl);

      const slider = document.createElement('input');
      slider.type = 'range';
      slider.id = key;
      slider.name = key;
      slider.min = '0';
      slider.max = '100';
      slider.step = '1';
      slider.value = '0';
      slider.className = 'inspection-slider';

      slider.addEventListener('input', () => {
        document.getElementById(key + 'Value').textContent = slider.value + '%';
        updateOverall();
      });

      row.append(head, slider);
      wrap.appendChild(row);
    });
  }

  /**
   * Recalculates the headline rating from the five scores.
   * Mirrors the server formula in src/utils/inspection.js so this preview
   * always matches what the public page will show.
   */
  function updateOverall() {
    const total = INSPECTION_CATEGORIES.reduce(
      (sum, pair) => sum + Number(document.getElementById(pair[0]).value || 0),
      0
    );
    const percent = Math.round(total / INSPECTION_CATEGORIES.length);
    const outOfTen = Math.round((percent / 10) * 10) / 10;
    document.getElementById('overallRating').textContent = outOfTen.toFixed(1) + '/10';
  }

  function setInspection(inspection) {
    INSPECTION_CATEGORIES.forEach((pair) => {
      const key = pair[0];
      const score = inspection ? Number(inspection[key]) || 0 : 0;
      document.getElementById(key).value = String(score);
      document.getElementById(key + 'Value').textContent = score + '%';
    });
    updateOverall();
  }

  /* ── Image manager ────────────────────────────────────────── */

  function renderImages() {
    const manager = document.getElementById('imageManager');
    const hint = document.getElementById('imageHint');
    manager.innerHTML = '';

    const total = savedImages.length + pendingFiles.length;
    hint.textContent = total
      ? total + ' of ' + MAX_IMAGES + ' images \u00b7 the one marked "Cover" is used on vehicle cards.'
      : 'No images yet.';

    savedImages.forEach((image, index) => {
      const tile = utils.el('figure', 'image-tile');
      if (image.is_cover) tile.classList.add('is-cover');

      const img = document.createElement('img');
      img.src = WM.config.API_BASE + image.image_path;
      img.alt = '';
      img.loading = 'lazy';
      img.addEventListener('click', () => {
        if (WM.lightbox) {
          WM.lightbox.open(savedImages.map((i) => WM.config.API_BASE + i.image_path), index);
        }
      });
      tile.appendChild(img);

      if (image.is_cover) tile.appendChild(utils.el('span', 'image-tile__badge', 'Cover'));

      const actions = utils.el('figcaption', 'image-tile__actions');

      const left = utils.el('button', 'icon-btn', '\u25c0');
      left.type = 'button';
      left.title = 'Move left';
      left.disabled = index === 0;
      left.addEventListener('click', () => moveSaved(index, -1));

      const right = utils.el('button', 'icon-btn', '\u25b6');
      right.type = 'button';
      right.title = 'Move right';
      right.disabled = index === savedImages.length - 1;
      right.addEventListener('click', () => moveSaved(index, 1));

      const cover = utils.el('button', 'icon-btn', '\u2605');
      cover.type = 'button';
      cover.title = 'Use as cover image';
      cover.disabled = Boolean(image.is_cover);
      cover.addEventListener('click', () => setCover(image.id));

      const del = utils.el('button', 'icon-btn icon-btn--danger', '\u2715');
      del.type = 'button';
      del.title = 'Delete image';
      del.addEventListener('click', () => deleteSaved(image));

      actions.append(left, right, cover, del);
      tile.appendChild(actions);
      manager.appendChild(tile);
    });

    pendingFiles.forEach((file, index) => {
      const tile = utils.el('figure', 'image-tile is-pending');

      const img = document.createElement('img');
      img.src = URL.createObjectURL(file);
      img.alt = '';
      img.addEventListener('load', () => URL.revokeObjectURL(img.src), { once: true });
      tile.appendChild(img);

      tile.appendChild(utils.el('span', 'image-tile__badge image-tile__badge--pending', 'Pending'));

      const actions = utils.el('figcaption', 'image-tile__actions');
      const del = utils.el('button', 'icon-btn icon-btn--danger', '\u2715');
      del.type = 'button';
      del.title = 'Remove before upload';
      del.addEventListener('click', () => {
        pendingFiles.splice(index, 1);
        renderImages();
      });
      actions.appendChild(del);
      tile.appendChild(actions);
      manager.appendChild(tile);
    });
  }

  async function moveSaved(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= savedImages.length) return;

    const swap = savedImages[index];
    savedImages[index] = savedImages[target];
    savedImages[target] = swap;

    renderImages();
    await persistOrder();
  }

  async function setCover(imageId) {
    savedImages = savedImages.map((image) => ({
      ...image,
      is_cover: image.id === imageId ? 1 : 0
    }));
    renderImages();
    await persistOrder();
  }

  async function persistOrder() {
    if (!editId) return;
    const cover = savedImages.find((image) => image.is_cover);
    try {
      await WM.api.patch('/api/admin/vehicles/' + editId + '/images/order', {
        order: savedImages.map((image) => image.id),
        coverId: cover ? cover.id : null
      });
    } catch (error) {
      WM.ui.toast('Could not save the image order.', 'danger');
    }
  }

  async function deleteSaved(image) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this image?',
      message: 'The image file will be permanently removed from the server.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/vehicles/images/' + image.id);
      savedImages = savedImages.filter((item) => item.id !== image.id);
      // The server promotes the next image when a cover is deleted; mirror
      // that here so the UI matches without another round-trip.
      if (image.is_cover && savedImages.length) savedImages[0].is_cover = 1;
      renderImages();
      WM.ui.toast('Image deleted.', 'success');
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the image.', 'danger');
    }
  }

  /** Validates chosen files client-side before queueing them. */
  function addFiles(fileList) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp'];

    Array.from(fileList).forEach((file) => {
      if (savedImages.length + pendingFiles.length >= MAX_IMAGES) {
        WM.ui.toast('You can attach at most ' + MAX_IMAGES + ' images.', 'warning');
        return;
      }
      if (allowed.indexOf(file.type) === -1) {
        WM.ui.toast('"' + file.name + '" is not a JPG, PNG or WEBP image.', 'warning');
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        WM.ui.toast('"' + file.name + '" is larger than 5 MB.', 'warning');
        return;
      }
      pendingFiles.push(file);
    });

    renderImages();
  }

  /** Uploads queued files for a vehicle id; returns true on success. */
  async function uploadPending(vehicleId) {
    if (!pendingFiles.length) return true;

    const formData = new FormData();
    pendingFiles.forEach((file) => formData.append('images', file));

    try {
      // WM.api passes FormData straight through (no JSON content-type).
      await WM.api.post('/api/admin/vehicles/' + vehicleId + '/images', formData);
      pendingFiles = [];
      return true;
    } catch (error) {
      WM.ui.toast(error.message || 'Images could not be uploaded.', 'danger');
      return false;
    }
  }

  function initImageControls() {
    const dropzone = document.getElementById('imageDropzone');
    const input = document.getElementById('imageInput');

    dropzone.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      addFiles(input.files);
      input.value = ''; // allow re-selecting the same file
    });

    ['dragenter', 'dragover'].forEach((type) => {
      dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        dropzone.classList.add('is-dragging');
      });
    });
    ['dragleave', 'drop'].forEach((type) => {
      dropzone.addEventListener(type, (event) => {
        event.preventDefault();
        dropzone.classList.remove('is-dragging');
      });
    });
    dropzone.addEventListener('drop', (event) => {
      if (event.dataTransfer && event.dataTransfer.files) addFiles(event.dataTransfer.files);
    });
  }

  /* ── Prefill (edit mode) ──────────────────────────────────── */

  function prefill(vehicle) {
    const set = (id, value) => {
      document.getElementById(id).value = value === null || value === undefined ? '' : value;
    };

    set('title', vehicle.title);
    set('brand', vehicle.brand);
    set('model', vehicle.model);
    set('year', vehicle.year);
    // MySQL returns DECIMAL prices as "5850000.00". The price field validates
    // as a whole number, so the decimal part is stripped before prefilling —
    // otherwise editing an existing vehicle fails validation on a field the
    // admin never touched.
    set('price', vehicle.price === null || vehicle.price === undefined
      ? ''
      : String(Math.round(Number(vehicle.price))));
    set('mileage', vehicle.mileage);
    set('description', vehicle.description);
    set('aboutVehicle', vehicle.about_vehicle);
    set('engine', vehicle.engine);
    set('engineCapacity', vehicle.engine_capacity_cc);
    set('color', vehicle.color);
    set('bodyType', vehicle.body_type);
    set('registrationYear', vehicle.registration_year);
    set('features', vehicle.features);

    // Location: fall back to the legacy columns for vehicles created before
    // the country/city fields existed.
    const country = vehicle.country || '';
    document.getElementById('country').value = country;
    refreshLocationLists(
      country,
      vehicle.city || vehicle.city_location || '',
      vehicle.registered_in || vehicle.registration_city || ''
    );

    document.getElementById('assemblyType').value = vehicle.assembly_type || '';
    document.getElementById('fuel').value = vehicle.fuel || 'Petrol';
    document.getElementById('transmission').value = vehicle.transmission || 'Manual';
    document.getElementById('categoryId').value =
      vehicle.category_id ? String(vehicle.category_id) : '';
    document.getElementById('isFeatured').checked = Boolean(vehicle.is_featured);

    const sold = vehicle.status === 'sold';
    document.getElementById('statusSold').checked = sold;
    document.getElementById('statusActive').checked = !sold;

    savedImages = vehicle.images || [];
    renderImages();
    setInspection(vehicle.inspection);

    WM.ui.initCharCounters(document);
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function init() {
    fillSelect('fuel', [
      ['Petrol', 'Petrol'], ['Diesel', 'Diesel'], ['Hybrid', 'Hybrid'],
      ['Electric', 'Electric'], ['CNG', 'CNG'], ['N/A', 'N/A (bicycles)']
    ]);
    fillSelect('transmission', [
      ['Automatic', 'Automatic'], ['Manual', 'Manual'], ['N/A', 'N/A (bicycles)']
    ]);
    fillCategories();
    initLocationControls();
    buildInspectionFields();
    initImageControls();
    renderImages();

    if (editId) {
      document.getElementById('formTitle').textContent = 'Edit Vehicle';
      WM.api
        .get('/api/admin/vehicles/' + editId)
        .then((response) => prefill(response.data))
        .catch(() => WM.ui.toast('This vehicle could not be loaded.', 'danger'));
    }

    const form = document.getElementById('vehicleForm');
    const submitButton = form.querySelector('button[type="submit"]');

    WM.validation.bindForm(
      form,
      {
        title: [{ rule: 'required' }, { rule: 'minLength', param: 3 }, { rule: 'maxLength', param: 120 }],
        brand: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 60 }],
        model: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 60 }],
        year: [
          { rule: 'required', message: 'Please enter the model year.' },
          { rule: 'number' },
          { rule: 'range', param: [1950, 2027], message: 'Year must be between 1950 and 2027.' }
        ],
        price: [
          { rule: 'required', message: 'Please enter the price in PKR.' },
          { rule: 'number', message: 'Price must be a whole number (PKR).' }
        ],
        mileage: [{ rule: 'number', message: 'Mileage must be a whole number.' }],
        engine_capacity_cc: [{ rule: 'number', message: 'Engine capacity must be a whole number (cc).' }],
        description: [{ rule: 'maxLength', param: 1000 }],
        about_vehicle: [{ rule: 'maxLength', param: 5000 }],
        features: [{ rule: 'maxLength', param: 2000 }],
        registration_year: [
          { rule: 'number', message: 'Registration year must be a whole number.' },
          { rule: 'range', param: [1950, 2027], message: 'Registration year must be between 1950 and 2027.' }
        ]
      },
      async (values) => {
        // NOTE: WM.validation.bindForm only returns fields that appear in the
        // schema above. Optional free-text fields have no validation rules, so
        // they must be read from the DOM explicitly or they are silently
        // dropped from the payload.
        const payload = Object.assign({}, values, {
          category_id: document.getElementById('categoryId').value,
          fuel: document.getElementById('fuel').value,
          transmission: document.getElementById('transmission').value,
          assembly_type: document.getElementById('assemblyType').value,
          engine: document.getElementById('engine').value.trim(),
          body_type: document.getElementById('bodyType').value.trim(),
          color: document.getElementById('color').value.trim(),
          status: document.getElementById('statusSold').checked ? 'sold' : 'active',
          is_featured: document.getElementById('isFeatured').checked ? '1' : '0',
          country: document.getElementById('country').value,
          city: readLocationValue('citySelect', 'cityCustom'),
          registered_in: readLocationValue('registeredInSelect', 'registeredInCustom'),
          registration_year: document.getElementById('registrationYear').value
        });

        // Inspection scores travel with the vehicle in the same request.
        INSPECTION_CATEGORIES.forEach((pair) => {
          payload[pair[0]] = document.getElementById(pair[0]).value;
        });

        WM.ui.setButtonLoading(submitButton, true);
        try {
          let vehicleId = editId;

          if (editId) {
            await WM.api.put('/api/admin/vehicles/' + editId, payload);
          } else {
            const response = await WM.api.post('/api/admin/vehicles', payload);
            vehicleId = response.data.id;
          }

          // Images upload after the vehicle exists so there is always an id
          // to attach them to.
          const uploaded = await uploadPending(vehicleId);

          WM.ui.toast(editId ? 'Vehicle updated.' : 'Vehicle created.', 'success');

          if (uploaded) {
            window.location.href = 'vehicles.html';
          } else if (!editId) {
            // Vehicle saved but images failed: reopen in edit mode so the
            // admin can retry without re-entering everything.
            window.location.href = 'vehicle-form.html?id=' + vehicleId;
          }
        } catch (error) {
          WM.ui.toast(error.message || 'Save failed.', 'danger');
        } finally {
          WM.ui.setButtonLoading(submitButton, false);
        }
      }
    );
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(init);
  });
})();
