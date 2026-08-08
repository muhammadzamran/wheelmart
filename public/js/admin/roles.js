/**
 * WheelMart Admin — Role management.
 *
 * Roles are assignable labels only: no permissions are attached, and
 * Super Admin remains the sole privileged tier. Protected roles cannot be
 * deleted or deactivated, and a role in use cannot be removed.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  let editingId = null;
  let rows = [];

  const form = document.getElementById('roleForm');
  const formWrap = document.getElementById('roleFormWrap');
  const tableBody = document.getElementById('rolesTableBody');

  function openForm(role) {
    editingId = role ? role.id : null;

    document.getElementById('roleName').value = role ? role.name : '';
    document.getElementById('roleDescription').value = role ? (role.description || '') : '';
    document.getElementById('roleActive').checked = role ? Boolean(role.is_active) : true;

    // The protected role stays permanently active.
    document.getElementById('roleActive').disabled = Boolean(role && role.is_system);
    document.getElementById('saveRoleBtn').textContent = role ? 'Update Role' : 'Save Role';

    form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('has-error'));
    form.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });

    formWrap.hidden = false;
    document.getElementById('roleName').focus();
  }

  function closeForm() {
    editingId = null;
    form.reset();
    document.getElementById('roleActive').disabled = false;
    formWrap.hidden = true;
  }

  function renderRows() {
    tableBody.innerHTML = '';

    if (!rows.length) {
      const cell = utils.el('td', 'is-empty', 'No roles yet.');
      cell.colSpan = 5;
      const row = utils.el('tr');
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }

    rows.forEach((role) => {
      const tr = utils.el('tr');

      const nameCell = utils.el('td');
      nameCell.appendChild(utils.el('strong', '', role.name));
      if (role.is_system) {
        nameCell.appendChild(utils.el('span', 'badge badge--featured', 'Protected'));
      }
      nameCell.appendChild(utils.el('span', 'muted-line', role.slug));

      const descCell = utils.el('td', 'quote-cell', role.description || '—');

      const countCell = utils.el('td');
      const count = Number(role.user_count);
      countCell.appendChild(utils.el(
        'span',
        count ? 'reply-count' : 'muted-line',
        count + (count === 1 ? ' user' : ' users')
      ));

      const statusCell = utils.el('td');
      statusCell.appendChild(utils.el(
        'span',
        role.is_active ? 'badge badge--success' : 'badge badge--muted',
        role.is_active ? 'Active' : 'Inactive'
      ));

      const actionsCell = utils.el('td');
      const actions = utils.el('div', 'row-actions');

      const editBtn = utils.el('button', 'btn btn--navy btn--sm', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openForm(role));
      actions.appendChild(editBtn);

      // Protected role: no deactivate, no delete.
      if (!role.is_system) {
        const toggleBtn = utils.el('button', 'btn btn--ghost btn--sm',
          role.is_active ? 'Deactivate' : 'Activate');
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', () => toggleStatus(role));

        const deleteBtn = utils.el('button', 'btn btn--danger btn--sm', 'Delete');
        deleteBtn.type = 'button';
        // A role in use cannot be deleted — disable with an explanation
        // rather than letting the click fail.
        if (count > 0) {
          deleteBtn.disabled = true;
          deleteBtn.title = 'Assigned to ' + count + ' user' + (count === 1 ? '' : 's')
            + ' — reassign them first.';
        } else {
          deleteBtn.addEventListener('click', () => remove(role));
        }

        actions.append(toggleBtn, deleteBtn);
      }

      actionsCell.appendChild(actions);
      tr.append(nameCell, descCell, countCell, statusCell, actionsCell);
      tableBody.appendChild(tr);
    });
  }

  async function load() {
    try {
      const response = await WM.api.get('/api/admin/roles');
      rows = response.data || [];
      renderRows();
    } catch (error) {
      WM.ui.toast(error.message || 'Roles could not be loaded.', 'danger');
    }
  }

  async function toggleStatus(role) {
    try {
      const response = await WM.api.patch('/api/admin/roles/' + role.id + '/status', {});
      WM.ui.toast(response.message, 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the role.', 'danger');
    }
  }

  async function remove(role) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this role?',
      message: `“${role.name}” will be permanently removed.`,
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/roles/' + role.id);
      WM.ui.toast('Role deleted.', 'success');
      if (editingId === role.id) closeForm();
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the role.', 'danger');
    }
  }

  function init() {
    if (!form) return;

    document.getElementById('addRoleBtn').addEventListener('click', () => openForm(null));
    document.getElementById('cancelRoleBtn').addEventListener('click', closeForm);

    const saveButton = document.getElementById('saveRoleBtn');

    WM.validation.bindForm(
      form,
      {
        name: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 60 }],
        description: [{ rule: 'maxLength', param: 255 }]
      },
      async (values) => {
        WM.ui.setButtonLoading(saveButton, true);

        const payload = {
          name: values.name,
          description: values.description || '',
          is_active: document.getElementById('roleActive').checked ? '1' : '0'
        };

        try {
          if (editingId) {
            await WM.api.put('/api/admin/roles/' + editingId, payload);
            WM.ui.toast('Role updated.', 'success');
          } else {
            await WM.api.post('/api/admin/roles', payload);
            WM.ui.toast('Role created.', 'success');
          }
          closeForm();
          load();
        } catch (error) {
          WM.ui.toast(error.message || 'Could not save the role.', 'danger');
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
