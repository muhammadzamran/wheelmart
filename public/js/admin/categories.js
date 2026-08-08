/**
 * WheelMart Admin — Category management.
 *
 * Full CRUD plus an active/inactive toggle. Inactive categories stay listed
 * here but are hidden from the public website.
 *
 * Two behaviours worth knowing:
 *  · The slug is generated once on creation and never changes on edit — the
 *    public "Browse by Type" icons and the AI Assistant match on it.
 *  · A category still used by vehicles cannot be deleted; the server explains
 *    how many are attached, and the button is disabled here to match.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  /** null = creating; a number = editing that category. */
  let editingId = null;
  let rows = [];
  let filter = '';
  let search = '';

  const form = document.getElementById('categoryForm');
  const formWrap = document.getElementById('categoryFormWrap');
  const tableBody = document.getElementById('categoriesTableBody');

  /* ── Form ─────────────────────────────────────────────────── */

  function openForm(category) {
    editingId = category ? category.id : null;

    document.getElementById('categoryName').value = category ? category.name : '';
    document.getElementById('categoryDescription').value =
      category && category.description ? category.description : '';
    document.getElementById('categoryOrder').value = category ? category.sort_order : '';
    document.getElementById('categoryActive').checked = category ? Boolean(category.is_active) : true;

    // Make the immutable slug explicit when editing, so renaming is not
    // mistaken for changing the category's identity.
    const hint = document.getElementById('slugHint');
    if (category) {
      hint.textContent = 'Slug: ' + category.slug + ' (fixed — renaming will not change it)';
      hint.hidden = false;
    } else {
      hint.hidden = true;
    }

    document.getElementById('saveCategoryBtn').textContent = category
      ? 'Update Category'
      : 'Save Category';

    form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('has-error'));
    form.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });

    formWrap.hidden = false;
    document.getElementById('categoryName').focus();
  }

  function closeForm() {
    editingId = null;
    form.reset();
    formWrap.hidden = true;
  }

  /* ── Table ────────────────────────────────────────────────── */

  function visibleRows() {
    return rows.filter((item) => {
      if (filter === 'active' && !item.is_active) return false;
      if (filter === 'inactive' && item.is_active) return false;
      if (search) {
        const haystack = (item.name + ' ' + item.slug).toLowerCase();
        if (haystack.indexOf(search.toLowerCase()) === -1) return false;
      }
      return true;
    });
  }

  function renderRows() {
    const list = visibleRows();
    tableBody.innerHTML = '';

    document.getElementById('countAll').textContent = rows.length;
    document.getElementById('countActive').textContent = rows.filter((r) => r.is_active).length;
    document.getElementById('countInactive').textContent = rows.filter((r) => !r.is_active).length;

    if (!list.length) {
      const cell = utils.el('td', 'is-empty',
        rows.length
          ? 'No categories match your filters.'
          : 'No categories yet. Add your first one above.');
      cell.colSpan = 6;
      const row = utils.el('tr');
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }

    list.forEach((item) => {
      const tr = utils.el('tr');
      const count = Number(item.vehicle_count);

      const nameCell = utils.el('td');
      nameCell.appendChild(utils.el('strong', '', item.name));

      const slugCell = utils.el('td');
      slugCell.appendChild(utils.el('span', 'muted-line', item.slug));

      const descCell = utils.el('td', 'quote-cell', item.description || '—');

      const countCell = utils.el('td');
      countCell.appendChild(utils.el(
        'span',
        count ? 'reply-count' : 'muted-line',
        count + (count === 1 ? ' vehicle' : ' vehicles')
      ));

      const statusCell = utils.el('td');
      statusCell.appendChild(utils.el(
        'span',
        item.is_active ? 'badge badge--success' : 'badge badge--muted',
        item.is_active ? 'Active' : 'Inactive'
      ));

      const actionsCell = utils.el('td');
      const actions = utils.el('div', 'row-actions');

      const editBtn = utils.el('button', 'btn btn--navy btn--sm', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openForm(item));

      const toggleBtn = utils.el('button', 'btn btn--ghost btn--sm',
        item.is_active ? 'Deactivate' : 'Activate');
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', () => toggleStatus(item));

      const deleteBtn = utils.el('button', 'btn btn--danger btn--sm', 'Delete');
      deleteBtn.type = 'button';
      if (count > 0) {
        // Deleting would orphan those vehicles, so block it up front and say why.
        deleteBtn.disabled = true;
        deleteBtn.title = 'Used by ' + count + ' vehicle' + (count === 1 ? '' : 's')
          + ' — move them to another category first, or deactivate this one.';
      } else {
        deleteBtn.addEventListener('click', () => remove(item));
      }

      actions.append(editBtn, toggleBtn, deleteBtn);
      actionsCell.appendChild(actions);

      tr.append(nameCell, slugCell, descCell, countCell, statusCell, actionsCell);
      tableBody.appendChild(tr);
    });
  }

  /* ── API ──────────────────────────────────────────────────── */

  async function load() {
    try {
      const response = await WM.api.get('/api/admin/categories');
      rows = response.data || [];
      renderRows();
    } catch (error) {
      WM.ui.toast(error.message || 'Categories could not be loaded.', 'danger');
    }
  }

  async function toggleStatus(item) {
    try {
      const response = await WM.api.patch('/api/admin/categories/' + item.id + '/status', {});
      WM.ui.toast(response.message, 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the category.', 'danger');
    }
  }

  async function remove(item) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this category?',
      message: `“${item.name}” will be permanently removed. `
        + 'If you only want to hide it from the website, use “Deactivate” instead.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/categories/' + item.id);
      WM.ui.toast('Category deleted.', 'success');
      if (editingId === item.id) closeForm();
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the category.', 'danger');
    }
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function init() {
    if (!form) return;

    document.getElementById('addCategoryBtn').addEventListener('click', () => openForm(null));
    document.getElementById('cancelCategoryBtn').addEventListener('click', closeForm);

    document.querySelectorAll('#statusTabs .filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#statusTabs .filter-tab')
          .forEach((other) => other.classList.remove('is-active'));
        tab.classList.add('is-active');
        filter = tab.dataset.filter || '';
        renderRows();
      });
    });

    let timer = null;
    document.getElementById('categorySearch').addEventListener('input', (event) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        search = event.target.value.trim();
        renderRows();
      }, 200);
    });

    const saveButton = document.getElementById('saveCategoryBtn');

    WM.validation.bindForm(
      form,
      {
        name: [
          { rule: 'required' },
          { rule: 'minLength', param: 2 },
          { rule: 'maxLength', param: 60 }
        ],
        description: [{ rule: 'maxLength', param: 255 }],
        sort_order: [{ rule: 'number', message: 'Display order must be a whole number.' }]
      },
      async (values) => {
        WM.ui.setButtonLoading(saveButton, true);

        const payload = Object.assign({}, values, {
          is_active: document.getElementById('categoryActive').checked ? '1' : '0'
        });

        try {
          if (editingId) {
            await WM.api.put('/api/admin/categories/' + editingId, payload);
            WM.ui.toast('Category updated.', 'success');
          } else {
            await WM.api.post('/api/admin/categories', payload);
            WM.ui.toast('Category created.', 'success');
          }
          closeForm();
          load();
        } catch (error) {
          WM.ui.toast(error.message || 'Could not save the category.', 'danger');
        } finally {
          WM.ui.setButtonLoading(saveButton, false);
        }
      }
    );

    load();
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(init);
  });
})();
