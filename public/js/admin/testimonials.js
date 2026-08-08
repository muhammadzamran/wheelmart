/**
 * WheelMart Admin — Testimonials management.
 *
 * Full CRUD over the testimonials shown in the homepage slider:
 * add, edit, publish/unpublish, reorder (move up/down) and delete.
 * Reuses the shared validation, toast and confirm helpers.
 */

(function () {
  'use strict';

  const utils = WM.utils;

  /** null = the form is in "create" mode; a number = editing that id. */
  let editingId = null;
  /** Latest rows from the API, kept so reorder can rebuild the id list. */
  let rows = [];

  const form = document.getElementById('testimonialForm');
  const formWrap = document.getElementById('testimonialFormWrap');
  const tableBody = document.getElementById('testimonialsTableBody');

  /* ── Form show / hide ─────────────────────────────────────── */

  function openForm(testimonial) {
    editingId = testimonial ? testimonial.id : null;

    document.getElementById('authorName').value = testimonial ? testimonial.author_name : '';
    document.getElementById('authorRole').value = testimonial ? testimonial.author_role : 'Verified Buyer';
    document.getElementById('quote').value = testimonial ? testimonial.quote : '';
    document.getElementById('rating').value = testimonial ? String(testimonial.rating) : '5';
    document.getElementById('isPublished').checked = testimonial
      ? Boolean(testimonial.is_published)
      : true;

    document.getElementById('saveTestimonialBtn').textContent = testimonial
      ? 'Update Testimonial'
      : 'Save Testimonial';

    // Clear any leftover validation state from a previous open.
    form.querySelectorAll('.form-group').forEach((group) => group.classList.remove('has-error'));
    form.querySelectorAll('.form-error').forEach((el) => { el.textContent = ''; });

    formWrap.hidden = false;
    WM.ui.initCharCounters(form);
    document.getElementById('authorName').focus();
  }

  function closeForm() {
    editingId = null;
    form.reset();
    formWrap.hidden = true;
  }

  /* ── Table rendering ──────────────────────────────────────── */

  function renderRows(list) {
    rows = list;
    tableBody.innerHTML = '';

    if (!list.length) {
      const cell = utils.el('td', 'is-empty', 'No testimonials yet. Add your first one above.');
      cell.colSpan = 6;
      const row = utils.el('tr');
      row.appendChild(cell);
      tableBody.appendChild(row);
      return;
    }

    list.forEach((item, index) => {
      const tr = utils.el('tr');

      // ── Order controls ──
      const orderCell = utils.el('td');
      const orderWrap = utils.el('div', 'order-controls');

      const up = utils.el('button', 'icon-btn', '▲');
      up.type = 'button';
      up.title = 'Move up';
      up.setAttribute('aria-label', `Move ${item.author_name} up`);
      up.disabled = index === 0;
      up.addEventListener('click', () => move(index, -1));

      const down = utils.el('button', 'icon-btn', '▼');
      down.type = 'button';
      down.title = 'Move down';
      down.setAttribute('aria-label', `Move ${item.author_name} down`);
      down.disabled = index === list.length - 1;
      down.addEventListener('click', () => move(index, 1));

      orderWrap.append(up, down);
      orderCell.appendChild(orderWrap);

      // ── Content cells ──
      const nameCell = utils.el('td');
      nameCell.append(
        utils.el('strong', '', item.author_name),
        utils.el('span', 'muted-line', item.author_role || 'Verified Buyer')
      );

      // Long quotes are truncated in the table; the full text lives in the form.
      const quoteText = item.quote.length > 90 ? `${item.quote.slice(0, 90)}…` : item.quote;
      const quoteCell = utils.el('td', 'quote-cell', quoteText);
      quoteCell.title = item.quote;

      const ratingCell = utils.el('td', '', '★'.repeat(item.rating));
      ratingCell.classList.add('rating-cell');

      const statusCell = utils.el('td');
      statusCell.appendChild(
        utils.el(
          'span',
          item.is_published ? 'badge badge--success' : 'badge badge--muted',
          item.is_published ? 'Published' : 'Hidden'
        )
      );

      // ── Actions ──
      const actionsCell = utils.el('td');
      const actions = utils.el('div', 'row-actions');

      // btn--navy (not btn--secondary): secondary is white-on-transparent and
      // is intended for dark backgrounds, so it disappears in this table.
      const editBtn = utils.el('button', 'btn btn--navy btn--sm', 'Edit');
      editBtn.type = 'button';
      editBtn.addEventListener('click', () => openForm(item));

      const toggleBtn = utils.el(
        'button',
        'btn btn--ghost btn--sm',
        item.is_published ? 'Hide' : 'Publish'
      );
      toggleBtn.type = 'button';
      toggleBtn.addEventListener('click', () => togglePublished(item));

      const deleteBtn = utils.el('button', 'btn btn--danger btn--sm', 'Delete');
      deleteBtn.type = 'button';
      deleteBtn.addEventListener('click', () => remove(item));

      actions.append(editBtn, toggleBtn, deleteBtn);
      actionsCell.appendChild(actions);

      tr.append(orderCell, nameCell, quoteCell, ratingCell, statusCell, actionsCell);
      tableBody.appendChild(tr);
    });
  }

  /* ── API operations ───────────────────────────────────────── */

  async function load() {
    try {
      const response = await WM.api.get('/api/admin/testimonials');
      renderRows(response.data || []);
    } catch (error) {
      WM.ui.toast(error.message || 'Testimonials could not be loaded.', 'danger');
    }
  }

  /** Swaps a row with its neighbour and persists the new order. */
  async function move(index, delta) {
    const target = index + delta;
    if (target < 0 || target >= rows.length) return;

    const reordered = rows.slice();
    [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
    renderRows(reordered); // optimistic: reflect the change immediately

    try {
      await WM.api.patch('/api/admin/testimonials/order', {
        order: reordered.map((item) => item.id)
      });
    } catch (error) {
      WM.ui.toast('Could not save the new order.', 'danger');
      load(); // fall back to the server's truth
    }
  }

  async function togglePublished(item) {
    try {
      await WM.api.put(`/api/admin/testimonials/${item.id}`, {
        author_name: item.author_name,
        author_role: item.author_role,
        quote: item.quote,
        rating: String(item.rating),
        is_published: item.is_published ? '0' : '1'
      });
      WM.ui.toast(item.is_published ? 'Testimonial hidden.' : 'Testimonial published.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not update the testimonial.', 'danger');
    }
  }

  async function remove(item) {
    const confirmed = await WM.ui.confirm({
      title: 'Delete this testimonial?',
      message: `“${item.author_name}” will be permanently removed from the homepage.`,
      confirmText: 'Delete'
    });
    if (!confirmed) return;

    try {
      await WM.api.del(`/api/admin/testimonials/${item.id}`);
      WM.ui.toast('Testimonial deleted.', 'success');
      load();
    } catch (error) {
      WM.ui.toast(error.message || 'Could not delete the testimonial.', 'danger');
    }
  }

  /* ── Init ─────────────────────────────────────────────────── */

  function init() {
    if (!form) return;

    document.getElementById('addTestimonialBtn')
      .addEventListener('click', () => openForm(null));
    document.getElementById('cancelTestimonialBtn')
      .addEventListener('click', closeForm);

    const saveButton = document.getElementById('saveTestimonialBtn');

    WM.validation.bindForm(
      form,
      {
        author_name: [
          { rule: 'required' },
          { rule: 'minLength', param: 2 },
          { rule: 'maxLength', param: 80 }
        ],
        quote: [
          { rule: 'required' },
          { rule: 'minLength', param: 10, message: 'Please write at least 10 characters.' },
          { rule: 'maxLength', param: 500 }
        ]
      },
      async (values) => {
        WM.ui.setButtonLoading(saveButton, true);

        const payload = {
          author_name: values.author_name,
          author_role: document.getElementById('authorRole').value.trim(),
          quote: values.quote,
          rating: document.getElementById('rating').value,
          is_published: document.getElementById('isPublished').checked ? '1' : '0'
        };

        try {
          if (editingId) {
            await WM.api.put(`/api/admin/testimonials/${editingId}`, payload);
            WM.ui.toast('Testimonial updated.', 'success');
          } else {
            await WM.api.post('/api/admin/testimonials', payload);
            WM.ui.toast('Testimonial added.', 'success');
          }
          closeForm();
          load();
        } catch (error) {
          WM.ui.toast(error.message || 'Could not save the testimonial.', 'danger');
        } finally {
          WM.ui.setButtonLoading(saveButton, false);
        }
      }
    );

    load();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
