/**
 * WheelMart Admin — Messages inbox.
 *
 * Status workflow, starring, search, date filters and pagination. The
 * conversation itself is handled by the shared WM.thread drawer, which the
 * enquiries inbox also uses.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  const state = { page: 1, limit: 15, status: '', search: '', starred: false, from: '', to: '' };

  const STATUS_CLASS = {
    new: 'badge--success',
    read: 'badge--featured',
    replied: 'badge--featured',
    resolved: 'badge--muted',
    closed: 'badge--muted'
  };

  const STATUS_OPTIONS = [
    ['new', 'New'], ['read', 'Read'], ['replied', 'Replied'],
    ['resolved', 'Resolved'], ['closed', 'Closed']
  ];

  function renderRows(messages) {
    const body = document.getElementById('messagesTableBody');
    body.innerHTML = '';

    if (!messages.length) {
      const cell = utils.el('td', 'is-empty',
        state.search || state.status || state.starred || state.from || state.to
          ? 'No messages match your filters.'
          : 'No messages yet. Contact form submissions appear here.');
      cell.colSpan = 6;
      const row = utils.el('tr');
      row.appendChild(cell);
      body.appendChild(row);
      return;
    }

    messages.forEach((item) => {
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

      // ── Customer ──
      const customer = utils.el('td');
      customer.appendChild(utils.el('strong', '', item.name));
      const mail = utils.el('a', 'muted-line', item.email);
      mail.href = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(item.email);
      mail.target = '_blank';
      mail.rel = 'noopener';
      customer.appendChild(mail);
      if (item.phone) {
        const tel = utils.el('a', 'muted-line', item.phone);
        tel.href = 'tel:' + item.phone.replace(/\s+/g, '');
        customer.appendChild(tel);
      }

      // ── Subject + preview ──
      const subjectCell = utils.el('td');
      if (item.subject) subjectCell.appendChild(utils.el('span', 'table-title', item.subject));
      const preview = item.message.length > 90 ? item.message.slice(0, 90) + '…' : item.message;
      const previewEl = utils.el('span', 'muted-line', preview);
      previewEl.title = item.message;
      subjectCell.appendChild(previewEl);
      if (item.reply_count) {
        subjectCell.appendChild(
          utils.el('span', 'reply-count', item.reply_count + (item.reply_count === 1 ? ' reply' : ' replies'))
        );
      }

      const dateCell = utils.el('td', '', WM.thread.formatDateTime(item.created_at));

      // ── Status ──
      const statusCell = utils.el('td');
      statusCell.appendChild(utils.el(
        'span',
        'badge ' + (STATUS_CLASS[item.status] || 'badge--muted'),
        item.status.charAt(0).toUpperCase() + item.status.slice(1)
      ));

      const select = document.createElement('select');
      select.className = 'form-control form-control--sm status-select';
      select.setAttribute('aria-label', 'Change status for ' + item.name);
      STATUS_OPTIONS.forEach((pair) => {
        const option = document.createElement('option');
        option.value = pair[0];
        option.textContent = pair[1];
        if (item.status === pair[0]) option.selected = true;
        select.appendChild(option);
      });
      select.addEventListener('change', () => updateStatus(item, select.value));
      statusCell.appendChild(select);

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

      tr.append(starCell, customer, subjectCell, dateCell, statusCell, actionsCell);
      body.appendChild(tr);
    });
  }

  /** Opens the shared conversation drawer for this message. */
  function openThread(item) {
    WM.thread.open({
      title: item.name,
      subtitle: item.subject || 'General message',
      detailUrl: '/api/admin/messages/' + item.id,
      repliesUrl: '/api/admin/messages/' + item.id + '/replies',
      replyBaseUrl: '/api/admin/messages/replies',
      onChange: load
    });
  }

  function renderCounts(counts) {
    const map = {
      countAll: counts.total, countNew: counts.new, countRead: counts.read,
      countReplied: counts.replied, countResolved: counts.resolved,
      countClosed: counts.closed, countStarred: counts.starred
    };
    Object.keys(map).forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = map[id] || 0;
    });
  }

  async function load() {
    try {
      const query = new URLSearchParams({ page: String(state.page), limit: String(state.limit) });
      if (state.status) query.set('status', state.status);
      if (state.search) query.set('q', state.search);
      if (state.starred) query.set('starred', '1');
      if (state.from) query.set('from', state.from);
      if (state.to) query.set('to', state.to);

      const response = await WM.api.get('/api/admin/messages?' + query.toString());
      const data = response.data;

      renderCounts(data.counts);
      renderRows(data.messages);

      document.getElementById('smtpNotice').hidden = Boolean(data.smtpConfigured);

      const total = data.pagination.total;
      document.getElementById('messageMeta').textContent =
        total === 1 ? '1 message' : total + ' messages';

      WM.pagination.render(document.getElementById('messagesPagination'), {
        page: data.pagination.page,
        totalPages: data.pagination.totalPages,
        onChange: (page) => {
          state.page = page;
          load();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
      });
    } catch (error) {
      WM.ui.toast('Messages could not be loaded.', 'danger');
    }
  }

  async function toggleStar(item) {
    try {
      await WM.api.patch('/api/admin/messages/' + item.id + '/star', {});
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update.', 'danger');
    }
  }

  async function updateStatus(item, status) {
    try {
      await WM.api.patch('/api/admin/messages/' + item.id + '/status', { status });
      WM.ui.toast('Status updated to ' + status + '.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the status.', 'danger');
    }
  }

  async function remove(item) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this message?',
      message: 'The message from ' + item.name + ' and all replies will be permanently removed.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del('/api/admin/messages/' + item.id);
      WM.ui.toast('Message deleted.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the message.', 'danger');
    }
  }

  /**
   * Checks the SMTP settings configured in .env.
   * The response contains only a success flag and a sanitised message —
   * credentials are never sent to the browser.
   */
  async function testSmtp() {
    const button = document.getElementById('smtpTestBtn');
    const result = document.getElementById('smtpTestResult');
    if (!button || !result) return;

    result.textContent = 'Checking…';
    result.className = 'smtp-test-result';
    WM.ui.setButtonLoading(button, true);

    try {
      const response = await WM.api.post('/api/admin/smtp/test', {});
      const ok = response.data && response.data.ok;
      result.textContent = response.message;
      result.className = 'smtp-test-result ' + (ok ? 'is-ok' : 'is-warn');
    } catch (error) {
      result.textContent = error.message || 'The connection test could not be run.';
      result.className = 'smtp-test-result is-warn';
    } finally {
      WM.ui.setButtonLoading(button, false);
    }
  }

  function init() {
    document.querySelectorAll('#statusTabs .filter-tab:not(.filter-tab--star)').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('#statusTabs .filter-tab')
          .forEach((other) => other.classList.remove('is-active'));
        tab.classList.add('is-active');
        state.status = tab.dataset.status || '';
        state.starred = false;
        document.getElementById('starredTab').setAttribute('aria-pressed', 'false');
        state.page = 1;
        load();
      });
    });

    // Starred is a toggle rather than a status, so it clears the status tabs.
    const starredTab = document.getElementById('starredTab');
    starredTab.addEventListener('click', () => {
      state.starred = !state.starred;
      starredTab.setAttribute('aria-pressed', String(state.starred));
      document.querySelectorAll('#statusTabs .filter-tab')
        .forEach((other) => other.classList.remove('is-active'));
      starredTab.classList.toggle('is-active', state.starred);
      if (!state.starred) {
        document.querySelector('#statusTabs .filter-tab[data-status=""]').classList.add('is-active');
      }
      state.status = '';
      state.page = 1;
      load();
    });

    const search = document.getElementById('messageSearch');
    let timer = null;
    search.addEventListener('input', () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        state.search = search.value.trim();
        state.page = 1;
        load();
      }, 300);
    });

    ['dateFrom', 'dateTo'].forEach((id) => {
      document.getElementById(id).addEventListener('change', () => {
        state.from = document.getElementById('dateFrom').value;
        state.to = document.getElementById('dateTo').value;
        state.page = 1;
        load();
      });
    });

    document.getElementById('clearFilters').addEventListener('click', () => {
      state.search = ''; state.from = ''; state.to = ''; state.status = ''; state.starred = false;
      search.value = '';
      document.getElementById('dateFrom').value = '';
      document.getElementById('dateTo').value = '';
      document.querySelectorAll('#statusTabs .filter-tab')
        .forEach((t) => t.classList.remove('is-active'));
      document.querySelector('#statusTabs .filter-tab[data-status=""]').classList.add('is-active');
      starredTab.setAttribute('aria-pressed', 'false');
      state.page = 1;
      load();
    });

    const smtpTestBtn = document.getElementById('smtpTestBtn');
    if (smtpTestBtn) smtpTestBtn.addEventListener('click', testSmtp);

    load();
  }

  document.addEventListener('DOMContentLoaded', () => {
    WM.adminReady.then(init);
  });
})();
