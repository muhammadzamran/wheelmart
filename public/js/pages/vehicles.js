/**
 * WheelMart — Vehicles listing page behavior.
 * Search + category filter + pagination, synced with the URL so filtered
 * results are shareable. Data comes from GET /api/vehicles.
 */

(function () {
  'use strict';

  const utils = WM.utils;
  const PAGE_SIZE = 9;

  const state = {
    search: utils.getQueryParam('search'),
    category: utils.getQueryParam('category'),
    page: Math.max(1, parseInt(utils.getQueryParam('page'), 10) || 1)
  };

  /* ── Toolbar ─────────────────────────────────────────────── */

  function initToolbar() {
    const form = document.getElementById('vehiclesFilterForm');
    const searchInput = document.getElementById('vehicleSearch');
    const categorySelect = document.getElementById('vehicleCategory');
    const resetButton = document.getElementById('vehiclesReset');

    // Restore current values from the URL.
    searchInput.value = state.search;

    // Fill the category select from the API, then restore selection.
    WM.api
      .get('/api/categories')
      .then((response) => {
        (response.data || []).forEach((category) => {
          const option = document.createElement('option');
          option.value = category.id;
          option.textContent = category.name;
          categorySelect.appendChild(option);
        });
        categorySelect.value = state.category;
      })
      .catch(() => {
        /* select keeps its "All Categories" option */
      });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      state.search = searchInput.value.trim();
      state.category = categorySelect.value;
      state.page = 1;
      syncUrl();
      loadVehicles();
    });

    resetButton.addEventListener('click', () => {
      state.search = '';
      state.category = '';
      state.page = 1;
      searchInput.value = '';
      categorySelect.value = '';
      syncUrl();
      loadVehicles();
    });
  }

  function syncUrl() {
    utils.setQueryParams({ search: state.search, category: state.category, page: state.page > 1 ? state.page : '' });
  }

  /* ── Data loading & rendering ────────────────────────────── */

  async function loadVehicles() {
    const grid = document.getElementById('vehiclesGrid');
    const paginationEl = document.getElementById('vehiclesPagination');
    const meta = document.getElementById('vehiclesMeta');

    WM.ui.showLoading(grid, 'Loading vehicles…');
    paginationEl.innerHTML = '';
    meta.textContent = '';

    const params = new URLSearchParams();
    if (state.search) params.set('search', state.search);
    if (state.category) params.set('category', state.category);
    params.set('page', String(state.page));
    params.set('limit', String(PAGE_SIZE));

    try {
      const response = await WM.api.get('/api/vehicles?' + params.toString());
      const { vehicles = [], pagination = {} } = response.data || {};

      if (!vehicles.length) {
        meta.textContent = '';
        WM.ui.showEmpty(grid, {
          icon: 'search',
          title: 'No vehicles found',
          text: state.search || state.category
            ? 'No vehicles match your search. Try different keywords or clear the filters.'
            : 'No vehicles are listed yet. Check back soon!',
          actionText: 'Clear filters',
          onAction: () => document.getElementById('vehiclesReset').click()
        });
        return;
      }

      meta.textContent = `Showing ${vehicles.length} of ${pagination.total} vehicle${pagination.total === 1 ? '' : 's'}`;
      WM.vehicleCard.renderGrid(grid, vehicles);

      WM.pagination.render(paginationEl, {
        page: pagination.page || state.page,
        totalPages: pagination.totalPages || 1,
        onChange: (page) => {
          state.page = page;
          syncUrl();
          loadVehicles();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } catch (error) {
      meta.textContent = '';
      WM.ui.showError(grid, {
        text: 'The vehicle list could not be loaded right now.',
        onRetry: loadVehicles
      });
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    initToolbar();
    loadVehicles();
  });
})();
