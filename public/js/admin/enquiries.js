/**
 * WheelMart Admin — Vehicle enquiries ("Send Us Message" leads).
 *
 * Shows which vehicle each customer was interested in, their contact details
 * and message, with status filtering, keyword search, pagination, a status
 * workflow (New → Replied → Closed) and delete.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  const state = {
    page: 1,
    limit: 15,
    status: '',
    search: ''
  };

  /** Shared with the messages inbox via the thread component. */
  const formatDateTime = (value) => WM.thread.formatDateTime(value);

  const STATUS_CLASS = {
    new: 'badge--success',
    read: 'badge--featured',
    replied: 'badge--featured',
    resolved: 'badge--muted',
    closed: 'badge--muted'
  };

  /* ── Rendering ────────────────────────────────────────────── */

  function renderRows(enquiries) {
    const body = document.getElementById('enquiriesTableBody');
    body.innerHTML = '';

    if (!enquiries.length) {
      const cell = utils.el('td', 'is-empty',
        state.search || state.status
          ? 'No enquiries match your filters.'
          : 'No enquiries yet. Messages sent from a vehicle will appear here.');
      cell.colSpan = 7;
      const row = utils.el('tr');
      row.appendChild(cell);
      body.appendChild(row);
      return;
    }

    enquiries.forEach((item) => {
      const tr = utils.el('tr');
      if (item.status === 'new') tr.classList.add('is-unread');

      // ── Star ──
      const starCell = utils.el('td', 'col-star');
      const star = utils.el('button', 'star-btn' + (item.is_starred ? ' is-on' : ''), '★');
      star.type = 'button';
      star.title = item.is_starred ? 'Remove from important' : 'Mark as important';
      star.setAttribute('aria-pressed', String(Boolean(item.is_starred)));
      star.addEventListener('click', () => toggleStar(item));
      starCell.appendChild(star);

      // ── Customer: name + clickable email/phone ──
      const customer = utils.el('td');
      customer.appendChild(utils.el('strong', '', item.name));

      const mail = utils.el('a', 'muted-line', item.email);
      // Gmail compose keeps working even without a desktop mail client.
      mail.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(item.email);
      mail.target = '_blank';
      mail.rel = 'noopener';

      const tel = utils.el('a', 'muted-line', item.phone);
      tel.href = 'tel:' + item.phone.replace(/\s+/g, '');

      customer.append(mail, tel);

      // ── Vehicle + quick view link ──
      const vehicleCell = utils.el('td');
      if (item.vehicle_title) {
        vehicleCell.appendChild(utils.el('span', 'table-title', item.vehicle_title));
        if (item.vehicle_id) {
          const view = utils.el('a', 'muted-line link-inline', 'View vehicle →');
          view.href = '../vehicle.html?id=' + item.vehicle_id;
          view.target = '_blank';
          view.rel = 'noopener';
          vehicleCell.appendChild(view);
        } else {
          // vehicle_id is NULL once a vehicle is deleted, but the stored
          // label keeps the enquiry meaningful.
          vehicleCell.appendChild(utils.el('span', 'muted-line', 'Vehicle no longer listed'));
        }
      } else {
        vehicleCell.appendChild(utils.el('span', 'muted-line', 'General enquiry'));
      }

      // ── Message (truncated, full text on hover) ──
      const messageText = item.message.length > 110
        ? item.message.slice(0, 110) + '…'
        : item.message;
      const messageCell = utils.el('td', 'quote-cell');
      messageCell.appendChild(document.createTextNode(messageText));
      messageCell.title = item.message;
      if (item.reply_count) {
        messageCell.appendChild(
          utils.el('span', 'reply-count',
            item.reply_count + (item.reply_count === 1 ? ' reply' : ' replies'))
        );
      }

      const dateCell = utils.el('td', '', formatDateTime(item.created_at));

      // ── Status dropdown ──
      const statusCell = utils.el('td');
      const badge = utils.el(
        'span',
        'badge ' + (STATUS_CLASS[item.status] || 'badge--muted'),
        item.status.charAt(0).toUpperCase() + item.status.slice(1)
      );

      const select = document.createElement('select');
      select.className = 'form-control form-control--sm status-select';
      select.setAttribute('aria-label', 'Change status for ' + item.name);
      [['new', 'New'], ['read', 'Read'], ['replied', 'Replied'], ['resolved', 'Resolved'], ['closed', 'Closed']].forEach((pair) => {
        const option = document.createElement('option');
        option.value = pair[0];
        option.textContent = pair[1];
        if (item.status === pair[0]) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener('change', () => updateStatus(item, select.value));

      statusCell.append(badge, select);

      // ── Actions ──
      const actionsCell = utils.el('td');
      const actions = utils.el('div', 'row-actions');

      const replyBtn = utils.el('button', 'btn btn--navy btn--sm', 'Reply');
      replyBtn.type = 'button';
      replyBtn.addEventListener('click', () => openThread(item));

      const deleteBtn = utils.el('button', 'btn btn--danger btn--sm', 'Delete');
      deleteBtn.type = 'button';
      deleteBtn.addEventListener('click', () => remove(item));

      actions.append(replyBtn, deleteBtn);
      actionsCell.appendChild(actions);

      tr.append(starCell, customer, vehicleCell, messageCell, dateCell, statusCell, actionsCell);
      body.appendChild(tr);
    });
  }

  function renderCounts(counts) {
    document.getElementById('countAll').textContent = counts.total;
    document.getElementById('countNew').textContent = counts.new;
    document.getElementById('countReplied').textContent = counts.replied;
    document.getElementById('countClosed').textContent = counts.closed;
  }

  /* ── API ──────────────────────────────────────────────────── */

  async function load() {
    const body = document.getElementById('enquiriesTableBody');

    try {
      const query = new URLSearchParams({
        page: String(state.page),
        limit: String(state.limit)
      });
      if (state.status) query.set('status', state.status);
      if (state.search) query.set('q', state.search);

      const response = await WM.api.get('/api/admin/enquiries?' + query.toString());
      const data = response.data;

      renderCounts(data.counts);
      renderRows(data.enquiries);

      const total = data.pagination.total;
      document.getElementById('enquiryMeta').textContent =
        total === 1 ? '1 enquiry' : total + ' enquiries';

      WM.pagination.render(document.getElementById('enquiriesPagination'), {
        page: data.pagination.page,
        totalPages: data.pagination.totalPages,
        onChange: (page) => {
          state.page = page;
          load();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } catch (error) {
      body.innerHTML = '';
      const cell = utils.el('td', 'is-empty', 'Enquiries could not be loaded.');
      cell.colSpan = 7;
      const row = utils.el('tr');
      row.appendChild(cell);
      body.appendChild(row);
    }
  }

  async function toggleStar(item) {
    try {
      await WM.api.patch('/api/admin/enquiries/' + item.id + '/star', {});
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update.', 'danger');
    }
  }

  async function updateStatus(item, status) {
    try {
      await WM.api.patch('/api/admin/enquiries/' + item.id + '/status', { status });
      WM.ui.toast('Status updated to ' + status + '.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the status.', 'danger');
    }
  }

  /** Opens the shared conversation drawer for this enquiry. */
  function openThread(item) {
    WM.thread.open({
      title: item.name,
      subtitle: item.vehicle_title || 'General enquiry',
      // Enquiries keep their vehicle link; general messages have none.
      vehicle: item.vehicle_id ? { id: item.vehicle_id, title: item.vehicle_title } : null,
      detailUrl: '/api/admin/enquiries/' + item.id,
      repliesUrl: '/api/admin/enquiries/' + item.id + '/replies',
      replyBaseUrl: '/api/admin/enquiries/replies',
      onChange: load
    });
  }

  async function remove(item) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this enquiry?',
      message: 'The enquiry from ' + item.name + ' will be permanently removed.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/enquiries/' + item.id);
      WM.ui.toast('Enquiry deleted.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the enquiry.', 'danger');
    }
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function init() {
    // Status tabs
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

    // Debounced search so typing doesn't fire a request per keystroke.
    const search = document.getElementById('enquirySearch');
    let timer = null;
    search.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        state.search = search.value.trim();
        state.page = 1;
        load();
      }, 300);
    });

    load();
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(init);
  });
})();
