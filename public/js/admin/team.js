/**
 * WheelMart Admin — Team member management.
 *
 * Full CRUD plus profile-photo upload/replace/remove, display ordering and an
 * active/inactive toggle. Inactive members stay here but are hidden from the
 * public About page.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  /** null = creating; a number = editing that member. */
  let editingId = null;
  /** Latest rows from the API (unfiltered). */
  let rows = [];
  let filter = '';
  let search = '';

  const form = document.getElementById('memberForm');
  const formWrap = document.getElementById('memberFormWrap');
  const tableBody = document.getElementById('teamTableBody');

  /* ── Form ─────────────────────────────────────────────────── */

  function openForm(member) {
    editingId = member ? member.id : null;

    const set = (id, value) => {
      document.getElementById(id).value = value === null || value === undefined ? '' : value;
    };

    set('memberName', member && member.name);
    set('memberPosition', member && member.position);
    set('memberEmail', member && member.email);
    set('memberPhone', member && member.phone);
    set('memberLinkedin', member && member.linkedin_url);
    set('memberGithub', member && member.github_url);
    set('memberBio', member && member.bio);
    set('memberOrder', member ? member.sort_order : '');
    document.getElementById('memberActive').checked = member ? Boolean(member.is_active) : true;

    document.getElementById('saveMemberBtn').textContent = member
      ? 'Update Team Member'
      : 'Save Team Member';

    // Photos can only be attached to a member that already exists.
    const photoSection = document.getElementById('photoSection');
    photoSection.hidden = !member;
    if (member) renderPhoto(member.photo);

    form.querySelectorAll('.form-group').forEach((g) => g.classList.remove('has-error'));
    form.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });

    formWrap.hidden = false;
    WM.ui.initCharCounters(form);
    document.getElementById('memberName').focus();
  }

  function closeForm() {
    editingId = null;
    form.reset();
    formWrap.hidden = true;
  }

  /** Shows the current photo, or a neutral initials placeholder. */
  function renderPhoto(photo) {
    const preview = document.getElementById('photoPreview');
    preview.innerHTML = '';

    if (photo) {
      const img = document.createElement('img');
      img.src = WM.config.API_BASE + photo;
      img.alt = 'Current profile photo';
      preview.appendChild(img);
      document.getElementById('removePhotoBtn').hidden = false;
    } else {
      preview.appendChild(utils.el('span', 'photo-editor__empty', 'No photo'));
      document.getElementById('removePhotoBtn').hidden = true;
    }
  }

  /* ── Table ────────────────────────────────────────────────── */

  /** Applies the active/inactive tab and the search box. */
  function visibleRows() {
    return rows.filter((item) => {
      if (filter === 'active' && !item.is_active) return false;
      if (filter === 'inactive' && item.is_active) return false;
      if (search) {
        const haystack = (item.name + ' ' + item.position).toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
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
        rows.length ? 'No team members match your filters.'
                    : 'No team members yet. Add your first one above.');
      cell.colSpan = 7;
      const row = utils.el('tr');
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }

    list.forEach((item, index) => {
      const tr = utils.el('tr');

      // ── Order controls (only meaningful when unfiltered) ──
      const orderCell = utils.el('td');
      const orderWrap = utils.el('div', 'order-controls');

      const up = utils.el('button', 'icon-btn', '▲');
      up.type = 'button';
      up.title = 'Move up';
      up.disabled = index === 0 || Boolean(filter) || Boolean(search);
      up.addEventListener('click', () => move(item, -1));

      const down = utils.el('button', 'icon-btn', '▼');
      down.type = 'button';
      down.title = 'Move down';
      down.disabled = index === list.length - 1 || Boolean(filter) || Boolean(search);
      down.addEventListener('click', () => move(item, 1));

      orderWrap.append(up, down);
      orderCell.append(orderWrap, utils.el('span', 'muted-line', '#' + item.sort_order));

      // ── Photo thumbnail ──
      const photoCell = utils.el('td');
      const avatar = utils.el('span', 'team-avatar');
      if (item.photo) {
        const img = document.createElement('img');
        img.src = WM.config.API_BASE + item.photo;
        img.alt = '';
        img.loading = 'lazy';
        avatar.appendChild(img);
      } else {
        avatar.textContent = item.name.split(' ').filter(Boolean)
          .map((p) => p[0]).join('').slice(0, 2).toUpperCase();
      }
      photoCell.appendChild(avatar);

      const nameCell = utils.el('td');
      nameCell.appendChild(utils.el('strong', '', item.name));
      if (item.email) nameCell.appendChild(utils.el('span', 'muted-line', item.email));

      const positionCell = utils.el('td', '', item.position);

      // ── Clickable profile links ──
      const linksCell = utils.el('td');
      const links = utils.el('div', 'team-links');
      if (item.linkedin_url) links.appendChild(profileLink(item.linkedin_url, 'in', 'LinkedIn'));
      if (item.github_url) links.appendChild(profileLink(item.github_url, 'gh', 'GitHub'));
      if (!links.children.length) links.appendChild(utils.el('span', 'muted-line', '—'));
      linksCell.appendChild(links);

      const statusCell = utils.el('td');
      statusCell.appendChild(utils.el(
        'span',
        item.is_active ? 'badge badge--success' : 'badge badge--muted',
        item.is_active ? 'Active' : 'Inactive'
      ));

      // ── Actions ──
      const actionsCell = utils.el('td');
      const actions = utils.el('div', 'row-actions');

      const editBtn = utils.el('button', 'btn btn--navy btn--sm', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openForm(item));

      const toggleBtn = utils.el('button', 'btn btn--ghost btn--sm',
        item.is_active ? 'Hide' : 'Show');
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', () => toggleActive(item));

      const deleteBtn = utils.el('button', 'btn btn--danger btn--sm', 'Delete');
      deleteBtn.type = 'button';
      deleteBtn.addEventListener('click', () => remove(item));

      actions.append(editBtn, toggleBtn, deleteBtn);
      actionsCell.appendChild(actions);

      tr.append(orderCell, photoCell, nameCell, positionCell, linksCell, statusCell, actionsCell);
      tableBody.appendChild(tr);
    });
  }

  function profileLink(url, kind, label) {
    const link = utils.el('a', 'team-link', kind === 'in' ? 'in' : 'GH');
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener';
    link.title = label;
    link.setAttribute('aria-label', label);
    return link;
  }

  /* ── API ──────────────────────────────────────────────────── */

  async function load() {
    try {
      const response = await WM.api.get('/api/admin/team');
      rows = response.data || [];
      renderRows();
    } catch (error) {
      WM.ui.toast('Team members could not be loaded.', 'danger');
    }
  }

  /** Swaps a member with its neighbour and persists the new order. */
  async function move(item, delta) {
    const index = rows.findIndex((r) => r.id === item.id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= rows.length) return;

    const reordered = rows.slice();
    const swap = reordered[index];
    reordered[index] = reordered[target];
    reordered[target] = swap;

    rows = reordered;
    renderRows(); // optimistic

    try {
      await WM.api.patch('/api/admin/team/order', { order: reordered.map((r) => r.id) });
      load();
    } catch (error) {
      WM.ui.toast('Could not save the new order.', 'danger');
      load();
    }
  }

  /** Flips visibility, resending the member's existing values. */
  async function toggleActive(item) {
    try {
      await WM.api.put('/api/admin/team/' + item.id, {
        name: item.name,
        position: item.position,
        bio: item.bio || '',
        email: item.email || '',
        phone: item.phone || '',
        linkedin_url: item.linkedin_url || '',
        github_url: item.github_url || '',
        sort_order: String(item.sort_order),
        is_active: item.is_active ? '0' : '1'
      });
      WM.ui.toast(item.is_active ? 'Hidden from the About page.' : 'Now visible on the About page.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the member.', 'danger');
    }
  }

  async function remove(item) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this team member?',
      message: `“${item.name}” and their photo will be permanently removed. `
        + 'If you only want to hide them, use “Hide” instead.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/team/' + item.id);
      WM.ui.toast('Team member deleted.', 'success');
      if (editingId === item.id) closeForm();
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the member.', 'danger');
    }
  }

  /* ── Photo ────────────────────────────────────────────────── */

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
      const response = await WM.api.post('/api/admin/team/' + editingId + '/photo', formData);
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
      message: 'The member will show their initials instead.',
      confirmText: 'Remove'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/team/' + editingId + '/photo');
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

    document.getElementById('addMemberBtn').addEventListener('click', () => openForm(null));
    document.getElementById('cancelMemberBtn').addEventListener('click', closeForm);

    document.getElementById('choosePhotoBtn')
      .addEventListener('click', () => document.getElementById('photoInput').click());
    document.getElementById('photoInput').addEventListener('change', (event) => {
      if (event.target.files && event.target.files[0]) uploadPhoto(event.target.files[0]);
      event.target.value = ''; // allow re-selecting the same file
    });
    document.getElementById('removePhotoBtn').addEventListener('click', removePhoto);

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
    document.getElementById('teamSearch').addEventListener('input', (event) => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        search = event.target.value.trim();
        renderRows();
      }, 200);
    });

    const saveButton = document.getElementById('saveMemberBtn');

    WM.validation.bindForm(
      form,
      {
        name: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 80 }],
        position: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 80 }],
        email: [{ rule: 'email' }],
        phone: [{ rule: 'phone' }],
        linkedin_url: [{ rule: 'url' }],
        github_url: [{ rule: 'url' }],
        bio: [{ rule: 'maxLength', param: 600 }]
      },
      async (values) => {
        WM.ui.setButtonLoading(saveButton, true);

        const payload = Object.assign({}, values, {
          sort_order: document.getElementById('memberOrder').value,
          is_active: document.getElementById('memberActive').checked ? '1' : '0'
        });

        try {
          if (editingId) {
            await WM.api.put('/api/admin/team/' + editingId, payload);
            WM.ui.toast('Team member updated.', 'success');
            closeForm();
          } else {
            const response = await WM.api.post('/api/admin/team', payload);
            WM.ui.toast('Team member added. You can now upload their photo.', 'success');
            // Reopen in edit mode so the photo can be attached immediately.
            await load();
            const created = rows.find((r) => r.id === response.data.id);
            if (created) openForm(created);
          }
          load();
        } catch (error) {
          WM.ui.toast(error.message || 'Could not save the team member.', 'danger');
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
