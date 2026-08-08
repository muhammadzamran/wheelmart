/**
 * WheelMart Admin — Admin user management.
 *
 * Add/edit/delete users, assign a role from the database, activate or
 * deactivate accounts, and upload a profile photo. Search, role/status
 * filters, sortable columns and pagination are all server-driven.
 *
 * Roles are labels only — Super Admin remains the sole privileged tier.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  const state = {
    page: 1, limit: 15, search: '', status: '', roleId: '',
    sort: 'name', dir: 'asc'
  };

  let editingId = null;
  let currentAdminId = null;
  let roles = [];

  const form = document.getElementById('userForm');
  const formWrap = document.getElementById('userFormWrap');
  const tableBody = document.getElementById('usersTableBody');

  function formatDateTime(value) {
    if (!value) return 'Never';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return 'Never';
    return date.toLocaleString('en-PK', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  /* ── Roles ────────────────────────────────────────────────── */

  async function loadRoles() {
    try {
      const response = await WM.api.get('/api/admin/roles/active');
      roles = response.data || [];

      const formSelect = document.getElementById('userRole');
      const filterSelect = document.getElementById('roleFilter');
      formSelect.innerHTML = '';
      filterSelect.innerHTML = '<option value="">All roles</option>';

      roles.forEach((role) => {
        const option = document.createElement('option');
        option.value = role.id;
        option.textContent = role.name;
        formSelect.appendChild(option);

        const filterOption = option.cloneNode(true);
        filterSelect.appendChild(filterOption);
      });
    } catch (error) {
      WM.ui.toast('Roles could not be loaded.', 'danger');
    }
  }

  /* ── Form ─────────────────────────────────────────────────── */

  function openForm(user) {
    editingId = user ? user.id : null;

    const set = (id, value) => {
      document.getElementById(id).value = value === null || value === undefined ? '' : value;
    };

    set('userFullName', user && (user.full_name || user.name));
    set('userUsername', user && user.username);
    set('userEmail', user && user.email);
    set('userPhone', user && user.phone);
    set('userPassword', '');
    set('userConfirm', '');
    document.getElementById('userRole').value = user && user.role_id ? String(user.role_id) : '';
    document.getElementById('userStatus').value = user ? user.status : 'active';

    // Password is optional when editing — blank keeps the existing one.
    const editing = Boolean(user);
    document.getElementById('pwHint').hidden = !editing;
    document.getElementById('pwRequired').hidden = editing;
    document.getElementById('pwConfirmRequired').hidden = editing;

    // Photos attach to an existing account only.
    document.getElementById('userPhotoSection').hidden = !editing;
    if (editing) renderPhoto(user.photo);

    document.getElementById('saveUserBtn').textContent = editing
      ? 'Update Admin User'
      : 'Save Admin User';

    form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('has-error'));
    form.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });

    formWrap.hidden = false;
    document.getElementById('userFullName').focus();
  }

  function closeForm() {
    editingId = null;
    form.reset();
    formWrap.hidden = true;
  }

  function renderPhoto(photo) {
    const preview = document.getElementById('userPhotoPreview');
    preview.innerHTML = '';

    if (photo) {
      const img = document.createElement('img');
      img.src = WM.config.API_BASE + photo;
      img.alt = 'Current profile photo';
      preview.appendChild(img);
      document.getElementById('removeUserPhotoBtn').hidden = false;
    } else {
      preview.appendChild(utils.el('span', 'photo-editor__empty', 'No photo'));
      document.getElementById('removeUserPhotoBtn').hidden = true;
    }
  }

  /* ── Table ────────────────────────────────────────────────── */

  function renderRows(users) {
    tableBody.innerHTML = '';

    if (!users.length) {
      const cell = utils.el('td', 'is-empty', 'No admin users match your filters.');
      cell.colSpan = 8;
      const row = utils.el('tr');
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }

    users.forEach((user) => {
      const tr = utils.el('tr');
      const isSelf = user.id === currentAdminId;
      const isSuper = user.role_slug === 'super_admin' || user.role === 'super_admin';

      const photoCell = utils.el('td');
      const avatar = utils.el('span', 'team-avatar');
      if (user.photo) {
        const img = document.createElement('img');
        img.src = WM.config.API_BASE + user.photo;
        img.alt = '';
        img.loading = 'lazy';
        avatar.appendChild(img);
      } else {
        avatar.textContent = (user.full_name || user.name || '?')
          .split(' ').filter(Boolean).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
      }
      photoCell.appendChild(avatar);

      const nameCell = utils.el('td');
      nameCell.appendChild(utils.el('strong', '', user.full_name || user.name));
      if (isSelf) nameCell.appendChild(utils.el('span', 'badge badge--featured', 'You'));

      const usernameCell = utils.el('td', '', user.username);

      const contactCell = utils.el('td');
      if (user.email) contactCell.appendChild(utils.el('span', 'muted-line', user.email));
      if (user.phone) contactCell.appendChild(utils.el('span', 'muted-line', user.phone));
      if (!user.email && !user.phone) contactCell.appendChild(utils.el('span', 'muted-line', '—'));

      const roleCell = utils.el('td');
      roleCell.appendChild(utils.el(
        'span',
        isSuper ? 'badge badge--featured' : 'badge badge--muted',
        user.role_name || user.role
      ));

      const statusCell = utils.el('td');
      statusCell.appendChild(utils.el(
        'span',
        user.status === 'active' ? 'badge badge--success' : 'badge badge--muted',
        user.status === 'active' ? 'Active' : 'Inactive'
      ));

      const loginCell = utils.el('td', '', formatDateTime(user.last_login_at));

      const actionsCell = utils.el('td');
      const actions = utils.el('div', 'row-actions');

      const editBtn = utils.el('button', 'btn btn--navy btn--sm', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openForm(user));
      actions.appendChild(editBtn);

      // Own account: no status toggle, no delete — prevents self-lockout.
      if (!isSelf) {
        const toggleBtn = utils.el('button', 'btn btn--ghost btn--sm',
          user.status === 'active' ? 'Deactivate' : 'Activate');
        toggleBtn.type = 'button';
        toggleBtn.addEventListener('click', () => toggleStatus(user));

        const deleteBtn = utils.el('button', 'btn btn--danger btn--sm', 'Delete');
        deleteBtn.type = 'button';
        deleteBtn.addEventListener('click', () => remove(user));

        actions.append(toggleBtn, deleteBtn);
      }

      actionsCell.appendChild(actions);

      tr.append(photoCell, nameCell, usernameCell, contactCell, roleCell,
        statusCell, loginCell, actionsCell);
      tableBody.appendChild(tr);
    });
  }

  /* ── API ──────────────────────────────────────────────────── */

  async function load() {
    try {
      const query = new URLSearchParams({
        page: String(state.page), limit: String(state.limit),
        sort: state.sort, dir: state.dir
      });
      if (state.search) query.set('q', state.search);
      if (state.status) query.set('status', state.status);
      if (state.roleId) query.set('role_id', state.roleId);

      const response = await WM.api.get('/api/admin/users?' + query.toString());
      const data = response.data;

      currentAdminId = data.currentAdminId;
      renderRows(data.users);

      WM.pagination.render(document.getElementById('usersPagination'), {
        page: data.pagination.page,
        totalPages: data.pagination.totalPages,
        onChange: (page) => {
          state.page = page;
          load();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } catch (error) {
      WM.ui.toast(error.message || 'Admin users could not be loaded.', 'danger');
    }
  }

  async function toggleStatus(user) {
    try {
      const response = await WM.api.patch('/api/admin/users/' + user.id + '/status', {});
      WM.ui.toast(response.message, 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the account.', 'danger');
    }
  }

  async function remove(user) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this admin account?',
      message: `“${user.full_name || user.name}” will be permanently removed. `
        + 'If you only want to block access, use “Deactivate” instead.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/users/' + user.id);
      WM.ui.toast('Admin account deleted.', 'success');
      if (editingId === user.id) closeForm();
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the account.', 'danger');
    }
  }

  async function uploadPhoto(file) {
    if (!editingId) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (allowed.indexOf(file.type) === -1) {
      WM.ui.toast('Please choose a JPG, PNG or WEBP image.', 'warning');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      WM.ui.toast('The photo must be 5 MB or smaller.', 'warning');
      return;
    }

    const formData = new FormData();
    formData.append('photo', file);

    try {
      const response = await WM.api.post('/api/admin/users/' + editingId + '/photo', formData);
      renderPhoto(response.data.photo);
      WM.ui.toast('Photo updated.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'The photo could not be uploaded.', 'danger');
    }
  }

  async function removePhoto() {
    if (!editingId) return;

    const confirmed = await WM.ui.confirm({
      title: 'Remove this photo?',
      message: 'The account will show its initials instead.',
      confirmText: 'Remove'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/users/' + editingId + '/photo');
      renderPhoto(null);
      WM.ui.toast('Photo removed.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not remove the photo.', 'danger');
    }
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function init() {
    if (!form) return;

    loadRoles().then(load);

    document.getElementById('addUserBtn').addEventListener('click', () => openForm(null));
    document.getElementById('cancelUserBtn').addEventListener('click', closeForm);

    document.getElementById('chooseUserPhotoBtn')
      .addEventListener('click', () => document.getElementById('userPhotoInput').click());
    document.getElementById('userPhotoInput').addEventListener('change', (event) => {
      if (event.target.files && event.target.files[0]) uploadPhoto(event.target.files[0]);
      event.target.value = '';
    });
    document.getElementById('removeUserPhotoBtn').addEventListener('click', removePhoto);

    document.querySelectorAll('#statusTabs .filter-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#statusTabs .filter-tab')
          .forEach((other) => other.classList.remove('is-active'));
        tab.classList.add('is-active');
        state.status = tab.dataset.status || '';
        state.page = 1;
        load();
      });
    });

    document.getElementById('roleFilter').addEventListener('change', (event) => {
      state.roleId = event.target.value;
      state.page = 1;
      load();
    });

    let timer = null;
    document.getElementById('userSearch').addEventListener('input', (event) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        state.search = event.target.value.trim();
        state.page = 1;
        load();
      }, 300);
    });

    // Sortable column headers toggle direction on repeat clicks.
    document.querySelectorAll('.admin-table th.sortable').forEach((th) => {
      th.addEventListener('click', () => {
        const column = th.dataset.sort;
        state.dir = (state.sort === column && state.dir === 'asc') ? 'desc' : 'asc';
        state.sort = column;

        document.querySelectorAll('.admin-table th.sortable')
          .forEach((other) => other.classList.remove('is-sorted-asc', 'is-sorted-desc'));
        th.classList.add(state.dir === 'asc' ? 'is-sorted-asc' : 'is-sorted-desc');

        state.page = 1;
        load();
      });
    });

    const saveButton = document.getElementById('saveUserBtn');

    WM.validation.bindForm(
      form,
      {
        full_name: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 80 }],
        username: [{ rule: 'required' }, { rule: 'username' }],
        email: [{ rule: 'email' }],
        phone: [{ rule: 'phone' }]
      },
      async (values) => {
        const password = document.getElementById('userPassword').value;
        const confirm = document.getElementById('userConfirm').value;

        // Client-side mirror of the server rules — the server re-checks.
        if (!editingId || password) {
          if (password.length < 8) {
            WM.ui.toast('The password must be at least 8 characters.', 'warning');
            return;
          }
          if (password !== confirm) {
            WM.ui.toast('The passwords do not match.', 'warning');
            return;
          }
        }

        const roleId = document.getElementById('userRole').value;
        if (!roleId) {
          WM.ui.toast('Please choose a role.', 'warning');
          return;
        }

        WM.ui.setButtonLoading(saveButton, true);

        const payload = Object.assign({}, values, {
          role_id: roleId,
          status: document.getElementById('userStatus').value,
          password,
          confirm_password: confirm
        });

        try {
          if (editingId) {
            await WM.api.put('/api/admin/users/' + editingId, payload);
            WM.ui.toast('Admin account updated.', 'success');
            closeForm();
          } else {
            const response = await WM.api.post('/api/admin/users', payload);
            WM.ui.toast('Admin account created. You can now add a photo.', 'success');
            await load();
            // Reopen in edit mode so a photo can be attached immediately.
            try {
              const created = await WM.api.get('/api/admin/users/' + response.data.id);
              openForm(created.data);
            } catch (lookupError) {
              closeForm();
            }
          }
          load();
        } catch (error) {
          WM.ui.toast(error.message || 'Could not save the admin account.', 'danger');
        } finally {
          WM.ui.setButtonLoading(saveButton, false);
        }
      }
    );
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(init);
  });
})();
