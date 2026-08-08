/**
 * WheelMart — Admin dashboard: statistics + recent vehicles + recent messages.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  function renderStats(stats) {
    const set = (id, value) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(value);
    };
    set('statVehicles', stats.vehicles);
    set('statFeatured', stats.featured);
    set('statCategories', stats.categories);
    set('statMessages', stats.messages);
  }

  function renderRecentVehicles(vehicles) {
    const body = document.getElementById('recentVehiclesBody');
    body.innerHTML = '';

    if (!vehicles.length) {
      const row = utils.el('tr');
      const cell = utils.el('td', '', 'No vehicles yet — add your first one from the Vehicles page.');
      cell.colSpan = 4;
      row.appendChild(cell);
      body.appendChild(row);
      return;
    }

    vehicles.forEach((vehicle) => {
      const row = utils.el('tr');

      const titleCell = utils.el('td');
      titleCell.appendChild(utils.el('span', 'table-title', vehicle.title));
      titleCell.appendChild(document.createElement('br'));
      titleCell.appendChild(utils.el('span', 'table-sub', `${vehicle.brand} · ${vehicle.year}`));
      row.appendChild(titleCell);

      row.appendChild(utils.el('td', '', vehicle.category_name || '—'));
      row.appendChild(utils.el('td', 'price', utils.formatPKR(vehicle.price)));

      const statusCell = utils.el('td');
      statusCell.appendChild(
        utils.el('span', 'badge ' + (vehicle.status === 'sold' ? 'badge--muted' : 'badge--success'),
          vehicle.status === 'sold' ? 'Sold' : 'Active')
      );
      row.appendChild(statusCell);

      body.appendChild(row);
    });
  }


  function load() {
    WM.api
      .get('/api/admin/stats')
      .then((response) => renderStats(response.data))
      .catch(() => WM.ui.toast('Statistics could not be loaded.', 'danger'));

    WM.api
      .get('/api/admin/vehicles?limit=5')
      .then((response) => renderRecentVehicles(response.data.vehicles || []))
      .catch(() => WM.ui.toast('Recent vehicles could not be loaded.', 'danger'));
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(load);
  });
})();
