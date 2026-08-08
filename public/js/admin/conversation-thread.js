/**
 * WheelMart Admin — Conversation thread drawer.
 *
 * A single reusable panel that shows the customer's original message, the
 * full reply history, and a reply composer. Both the Messages inbox and the
 * Vehicle Enquiries inbox open it, passing only the endpoint paths — so the
 * threading UI exists once rather than being duplicated per inbox.
 *
 * Usage:
 *   WM.thread.open({
 *     title, subtitle, vehicle: {id, title} | null,
 *     detailUrl, repliesUrl, replyBaseUrl,
 *     onChange: () => reloadTheList()
 *   });
 */

window.WM = window.WM || {};

WM.thread = (function () {
  'use strict';

  const utils = WM.utils;
  let overlay = null;
  let config = null;

  /** Readable local date + time for every message and reply. */
  function formatDateTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('en-PK', {
      day: '2-digit', month: 'short', year: 'numeric',
      hour: '2-digit', minute: '2-digit'
    });
  }

  const DELIVERY_LABEL = {
    sent: ['Emailed', 'delivery--sent'],
    pending: ['Email pending', 'delivery--pending'],
    failed: ['Email failed', 'delivery--failed']
  };

  function close() {
    if (!overlay) return;
    document.removeEventListener('keydown', onKeydown);
    document.body.style.overflow = '';
    overlay.remove();
    overlay = null;
    config = null;
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
  }

  /* ── Rendering ────────────────────────────────────────────── */

  function renderOriginal(data) {
    const wrap = utils.el('article', 'thread-msg thread-msg--customer');

    const head = utils.el('div', 'thread-msg__head');
    head.append(
      utils.el('strong', '', data.name),
      utils.el('span', 'thread-msg__time', formatDateTime(data.created_at))
    );

    const meta = utils.el('p', 'thread-msg__meta');
    meta.textContent = data.email + (data.phone ? ' · ' + data.phone : '');

    wrap.append(head, meta);

    if (data.subject) {
      wrap.appendChild(utils.el('p', 'thread-msg__subject', data.subject));
    }

    wrap.appendChild(utils.el('p', 'thread-msg__body', data.message));
    return wrap;
  }

  function renderReply(reply) {
    const wrap = utils.el('article', 'thread-msg thread-msg--admin');
    wrap.dataset.replyId = reply.id;

    const head = utils.el('div', 'thread-msg__head');
    head.append(
      utils.el('strong', '', reply.admin_name || 'WheelMart'),
      utils.el('span', 'thread-msg__time', formatDateTime(reply.created_at))
    );

    const delivery = DELIVERY_LABEL[reply.email_status] || DELIVERY_LABEL.pending;
    const badge = utils.el('span', 'delivery-badge ' + delivery[1], delivery[0]);
    if (reply.error_note) badge.title = reply.error_note;
    head.appendChild(badge);

    const body = utils.el('p', 'thread-msg__body', reply.body);

    const actions = utils.el('div', 'thread-msg__actions');

    const editBtn = utils.el('button', 'link-btn', 'Edit');
    editBtn.type = 'button';
    editBtn.addEventListener('click', () => startEdit(wrap, reply, body));

    const deleteBtn = utils.el('button', 'link-btn link-btn--danger', 'Delete');
    deleteBtn.type = 'button';
    deleteBtn.addEventListener('click', () => removeReply(reply));

    actions.append(editBtn, deleteBtn);
    wrap.append(head, body, actions);
    return wrap;
  }

  /** Swaps a reply's text for an inline editor. */
  function startEdit(wrap, reply, bodyEl) {
    if (wrap.querySelector('.thread-edit')) return;

    const editor = utils.el('div', 'thread-edit');
    const textarea = document.createElement('textarea');
    textarea.className = 'form-control';
    textarea.rows = 4;
    textarea.maxLength = 5000;
    textarea.value = reply.body;

    const actions = utils.el('div', 'thread-edit__actions');
    const save = utils.el('button', 'btn btn--primary btn--sm', 'Save');
    save.type = 'button';
    const cancel = utils.el('button', 'btn btn--ghost btn--sm', 'Cancel');
    cancel.type = 'button';

    cancel.addEventListener('click', () => {
      editor.remove();
      bodyEl.hidden = false;
    });

    save.addEventListener('click', async () => {
      const text = textarea.value.trim();
      if (!text) {
        WM.ui.toast('The reply cannot be empty.', 'warning');
        return;
      }
      WM.ui.setButtonLoading(save, true);
      try {
        await WM.api.put(config.replyBaseUrl + '/' + reply.id, { body: text });
        WM.ui.toast('Reply updated.', 'success');
        await load();
        if (config.onChange) config.onChange();
      } catch (error) {
        WM.ui.toast(error.message || 'Could not update the reply.', 'danger');
      } finally {
        WM.ui.setButtonLoading(save, false);
      }
    });

    actions.append(save, cancel);
    editor.append(textarea, actions);

    bodyEl.hidden = true;
    bodyEl.parentNode.insertBefore(editor, bodyEl.nextSibling);
    textarea.focus();
  }

  async function removeReply(reply) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this reply?',
      message: 'It will be removed from the conversation history.',
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del(config.replyBaseUrl + '/' + reply.id);
      WM.ui.toast('Reply deleted.', 'success');
      await load();
      if (config.onChange) config.onChange();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the reply.', 'danger');
    }
  }

  /* ── Data ─────────────────────────────────────────────────── */

  async function load() {
    const body = overlay.querySelector('.thread-drawer__body');
    body.innerHTML = '';

    try {
      const response = await WM.api.get(config.detailUrl);
      const data = response.data;

      // The detail endpoint returns either `message` or `enquiry`.
      const original = data.message || data.enquiry;

      body.appendChild(renderOriginal(original));
      (data.replies || []).forEach((reply) => body.appendChild(renderReply(reply)));

      if (!data.replies || !data.replies.length) {
        body.appendChild(utils.el('p', 'thread-empty', 'No replies yet.'));
      }

      // Warn once at the top of the composer when SMTP is off.
      const warn = overlay.querySelector('.thread-drawer__smtp');
      warn.hidden = Boolean(data.smtpConfigured);

      body.scrollTop = body.scrollHeight;
    } catch (error) {
      body.appendChild(utils.el('p', 'thread-empty', 'This conversation could not be loaded.'));
    }
  }

  /* ── Open ─────────────────────────────────────────────────── */

  function open(options) {
    close();
    config = options;

    overlay = utils.el('div', 'thread-overlay');

    const drawer = utils.el('aside', 'thread-drawer');
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Conversation with ' + options.title);

    // ── Header ──
    const head = utils.el('header', 'thread-drawer__head');
    const titles = utils.el('div');
    titles.append(
      utils.el('h3', '', options.title),
      utils.el('p', 'thread-drawer__sub', options.subtitle || '')
    );

    const closeBtn = utils.el('button', 'thread-drawer__close', '\u2715');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close conversation');
    closeBtn.addEventListener('click', close);

    head.append(titles, closeBtn);

    // Vehicle link, only for enquiries that still have a vehicle.
    if (options.vehicle && options.vehicle.id) {
      const link = utils.el('a', 'thread-drawer__vehicle', '\u2192 ' + options.vehicle.title);
      link.href = '../vehicle.html?id=' + options.vehicle.id;
      link.target = '_blank';
      link.rel = 'noopener';
      titles.appendChild(link);
    }

    // ── Body (filled by load) ──
    const body = utils.el('div', 'thread-drawer__body');

    // ── Composer ──
    const footer = utils.el('footer', 'thread-drawer__footer');

    const smtpWarn = utils.el(
      'p',
      'thread-drawer__smtp',
      'SMTP is not configured — this reply will be saved but not emailed yet.'
    );
    smtpWarn.hidden = true;

    const textarea = document.createElement('textarea');
    textarea.className = 'form-control';
    textarea.rows = 3;
    textarea.maxLength = 5000;
    textarea.placeholder = 'Write your reply…';
    textarea.setAttribute('aria-label', 'Your reply');

    const sendBtn = utils.el('button', 'btn btn--primary', 'Send Reply');
    sendBtn.type = 'button';

    async function send() {
      const text = textarea.value.trim();
      if (!text) {
        WM.ui.toast('Please write a reply first.', 'warning');
        textarea.focus();
        return;
      }

      WM.ui.setButtonLoading(sendBtn, true);
      try {
        const response = await WM.api.post(config.repliesUrl, { body: text });
        textarea.value = '';
        // "pending" is an expected outcome, not an error — show it as info.
        const tone = response.data && response.data.emailStatus === 'sent' ? 'success' : 'info';
        WM.ui.toast(response.message || 'Reply saved.', tone);
        await load();
        if (config.onChange) config.onChange();
      } catch (error) {
        WM.ui.toast(error.message || 'Could not send the reply.', 'danger');
      } finally {
        WM.ui.setButtonLoading(sendBtn, false);
      }
    }

    sendBtn.addEventListener('click', send);
    // Ctrl/Cmd + Enter sends, plain Enter keeps making new lines.
    textarea.addEventListener('keydown', (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') send();
    });

    const composer = utils.el('div', 'thread-composer');
    composer.append(textarea, sendBtn);
    footer.append(smtpWarn, composer);

    drawer.append(head, body, footer);
    overlay.appendChild(drawer);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', onKeydown);

    load();
    textarea.focus();
  }

  return { open, close, formatDateTime };
})();
