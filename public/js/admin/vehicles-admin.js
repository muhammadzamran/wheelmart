/**
 * WheelMart — Admin vehicle management: searchable table, pagination,
 * delete confirmation dialog, toasts.
 */

(function () {
  'use strict';

  const utils = WM.utils;
  const PAGE_SIZE = 10;

  const state = { search: '', page: 1 };

  function buildRow(vehicle) {
    const row = utils.el('tr');

    const thumbCell = utils.el('td');
    // Same rule as the public vehicle card: prefer the gallery cover image,
    // falling back to the legacy single-image column for older vehicles.
    const coverPath = vehicle.cover_image || vehicle.image;
    if (coverPath) {
      const img = utils.el('img', 'table-thumb');
      img.src = WM.config.API_BASE + coverPath;
      img.alt = vehicle.title;
      thumbCell.appendChild(img);
    } else {
      const empty = utils.el('div', 'table-thumb table-thumb--empty');
      empty.innerHTML = utils.icon('car');
      thumbCell.appendChild(empty);
    }
    row.appendChild(thumbCell);

    const titleCell = utils.el('td');
    titleCell.appendChild(utils.el('span', 'table-title', vehicle.title));
    titleCell.appendChild(document.createElement('br'));
    titleCell.appendChild(utils.el('span', 'table-sub', `${vehicle.brand} · ${vehicle.model} · ${vehicle.year}`));
    row.appendChild(titleCell);

    row.appendChild(utils.el('td', '', vehicle.category_name || '—'));
    row.appendChild(utils.el('td', 'price', utils.formatPKR(vehicle.price)));

    // Status badge doubles as a one-click Available/Sold toggle, so the
    // admin can mark something sold without opening the full edit form.
    const statusCell = utils.el('td');
    const isSold = vehicle.status === 'sold';

    const statusToggle = utils.el(
      'button',
      'badge badge--action ' + (isSold ? 'badge--muted' : 'badge--success'),
      isSold ? 'Sold Out' : 'Available'
    );
    statusToggle.type = 'button';
    statusToggle.title = isSold ? 'Mark as available' : 'Mark as sold out';
    statusToggle.setAttribute(
      'aria-label',
      `${vehicle.title} is ${isSold ? 'sold out' : 'available'} — click to change`
    );
    statusToggle.addEventListener('click', () => toggleStatus(vehicle));
    statusCell.appendChild(statusToggle);

    if (vehicle.is_featured) {
      statusCell.appendChild(document.createTextNode(' '));
      statusCell.appendChild(utils.el('span', 'badge badge--featured', 'Featured'));
    }
    row.appendChild(statusCell);

    const actionsCell = utils.el('td', 'table-actions');

    const editLink = utils.el('a', 'icon-btn');
    editLink.href = `vehicle-form.html?id=${vehicle.id}`;
    editLink.setAttribute('aria-label', `Edit ${vehicle.title}`);
    editLink.innerHTML = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';

    const deleteButton = utils.el('button', 'icon-btn icon-btn--danger');
    deleteButton.type = 'button';
    deleteButton.setAttribute('aria-label', `Delete ${vehicle.title}`);
    deleteButton.innerHTML = utils.icon('trash');
    deleteButton.addEventListener('click', () => confirmDelete(vehicle));

    actionsCell.append(editLink, deleteButton);
    row.appendChild(actionsCell);

    return row;
  }

  /**
   * Flips a vehicle between Available and Sold Out.
   * Sends the vehicle's existing values back with only `status` changed, so
   * nothing else is overwritten by the update.
   */
  async function toggleStatus(vehicle) {
    const nextStatus = vehicle.status === 'sold' ? 'active' : 'sold';

    try {
      // Fetch the full record first: the list endpoint returns a summary, and
      // PUT replaces every column.
      const current = (await WM.api.get(`/api/admin/vehicles/${vehicle.id}`)).data;

      const payload = Object.assign({}, current, {
        status: nextStatus,
        is_featured: current.is_featured ? '1' : '0',
        // MySQL returns DECIMAL as "5850000.00", which fails the server's
        // whole-number rule for price. Round it back to an integer.
        price: current.price === null || current.price === undefined
          ? ''
          : String(Math.round(Number(current.price)))
      });
      // Nested/derived fields are not part of the vehicle update payload.
      delete payload.images;
      delete payload.inspection;
      delete payload.inspectionReport;
      delete payload.category_name;
      delete payload.cover_image;

      // Preserve the existing inspection scores through the update.
      if (current.inspection) Object.assign(payload, current.inspection);

      await WM.api.put(`/api/admin/vehicles/${vehicle.id}`, payload);
      WM.ui.toast(
        nextStatus === 'sold' ? 'Marked as sold out.' : 'Marked as available.',
        'success'
      );
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the status.', 'danger');
    }
  }

  async function confirmDelete(vehicle) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this vehicle?',
      message: `"${vehicle.title}" will be permanently removed from the marketplace.`,
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del(`/api/admin/vehicles/${vehicle.id}`);
      WM.ui.toast('Vehicle deleted.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Delete failed.', 'danger');
    }
  }

  async function load() {
    const body = document.getElementById('vehiclesTableBody');
    const paginationEl = document.getElementById('adminVehiclesPagination');
    const meta = document.getElementById('adminVehiclesMeta');

    body.innerHTML = '';
    const loadingRow = utils.el('tr');
    const loadingCell = utils.el('td', 'text-center');
    loadingCell.colSpan = 6;
    loadingCell.appendChild(utils.el('div', 'loading-region', ''));
    loadingRow.appendChild(loadingCell);
    body.appendChild(loadingRow);

    const params = new URLSearchParams();
    if (state.search) params.set('search', state.search);
    params.set('page', String(state.page));
    params.set('limit', String(PAGE_SIZE));

    try {
      const response = await WM.api.get('/api/admin/vehicles?' + params.toString());
      const { vehicles = [], pagination = {} } = response.data || {};

      body.innerHTML = '';
      meta.textContent = `(${pagination.total || 0})`;

      if (!vehicles.length) {
        const row = utils.el('tr');
        const cell = utils.el('td', 'text-center text-muted');
        cell.colSpan = 6;
        cell.style.padding = '40px 16px';
        cell.textContent = state.search
          ? 'No vehicles match your search.'
          : 'No vehicles yet — click "Add Vehicle" to create the first one.';
        row.appendChild(cell);
        body.appendChild(row);
        paginationEl.innerHTML = '';
        return;
      }

      vehicles.forEach((vehicle) => body.appendChild(buildRow(vehicle)));

      WM.pagination.render(paginationEl, {
        page: pagination.page || state.page,
        totalPages: pagination.totalPages || 1,
        onChange: (page) => {
          state.page = page;
          load();
        }
      });
    } catch (error) {
      body.innerHTML = '';
      const row = utils.el('tr');
      const cell = utils.el('td', 'text-center text-muted');
      cell.colSpan = 6;
      cell.style.padding = '40px 16px';
      cell.textContent = 'Vehicles could not be loaded. Please try again.';
      row.appendChild(cell);
      body.appendChild(row);
      WM.ui.toast(error.message || 'Loading failed.', 'danger');
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(() => {
      const searchForm = document.getElementById('adminVehicleSearchForm');
      const searchInput = document.getElementById('adminVehicleSearch');

      searchForm.addEventListener('submit', (event) => {
        event.preventDefault();
        state.search = searchInput.value.trim();
        state.page = 1;
        load();
      });

      load();
    });
  });
})();
