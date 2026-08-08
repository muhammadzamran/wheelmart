/**
 * WheelMart — Vehicle enquiry modal ("Send Us Message").
 *
 * Opened from a vehicle card or the vehicle details page. The vehicle is
 * identified by id only; the server resolves the title itself, so the
 * customer cannot spoof which vehicle an enquiry refers to.
 *
 * Usage:  WM.enquiryModal.open({ id: 12, title: 'Toyota Premio 2019' });
 */

window.WM = window.WM || {};

WM.enquiryModal = (function () {
  'use strict';

  const utils = WM.utils;
  let overlay = null;

  function close() {
    if (!overlay) return;
    document.removeEventListener('keydown', onKeydown);
    document.body.style.overflow = '';
    overlay.remove();
    overlay = null;
  }

  function onKeydown(event) {
    if (event.key === 'Escape') close();
  }

  /** Builds one labelled field with its inline error slot. */
  function field(id, label, type, placeholder, attrs) {
    const group = utils.el('div', 'form-group');

    const labelEl = utils.el('label', 'form-label', label + ' ');
    labelEl.setAttribute('for', id);
    labelEl.appendChild(utils.el('span', 'required', '*'));

    const input = type === 'textarea'
      ? document.createElement('textarea')
      : document.createElement('input');

    if (type !== 'textarea') input.type = type;
    input.id = id;
    input.name = id;
    input.className = 'form-control';
    input.placeholder = placeholder;
    Object.keys(attrs || {}).forEach((key) => input.setAttribute(key, attrs[key]));

    const error = utils.el('p', 'form-error');
    error.setAttribute('aria-live', 'polite');

    group.append(labelEl, input, error);
    return group;
  }

  /**
   * Opens the enquiry form for a vehicle.
   * @param {{id:number, title:string}} vehicle
   */
  function open(vehicle) {
    close();

    overlay = utils.el('div', 'modal-overlay');

    const panel = utils.el('div', 'modal-panel modal-panel--form');
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Send us a message about this vehicle');

    // ── Header ──
    const head = utils.el('div', 'enquiry-modal__head');
    head.append(
      utils.el('h3', '', 'Send Us a Message'),
      utils.el('p', 'enquiry-modal__vehicle', vehicle.title)
    );

    const closeBtn = utils.el('button', 'enquiry-modal__close', '\u2715');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', 'Close');
    closeBtn.addEventListener('click', close);

    // ── Form ──
    const form = document.createElement('form');
    form.noValidate = true;
    form.className = 'enquiry-form';

    form.append(
      field('name', 'Full Name', 'text', 'Your full name', { maxlength: '80', autocomplete: 'name' }),
      field('email', 'Email Address', 'email', 'you@example.com', { maxlength: '120', autocomplete: 'email' }),
      field('phone', 'Phone Number', 'tel', '03XX XXXXXXX', { maxlength: '20', autocomplete: 'tel', inputmode: 'tel' }),
      field('message', 'Message', 'textarea', 'Is this vehicle still available? I would like to know more…', { maxlength: '500', rows: '4', 'data-maxlength': '500' })
    );

    const actions = utils.el('div', 'enquiry-form__actions');
    const submit = utils.el('button', 'btn btn--primary', 'Send Message');
    submit.type = 'submit';
    const cancel = utils.el('button', 'btn btn--ghost', 'Cancel');
    cancel.type = 'button';
    cancel.addEventListener('click', close);
    actions.append(submit, cancel);

    form.appendChild(actions);
    form.appendChild(utils.el(
      'p',
      'form-note',
      "Fields marked * are required. We'll never share your information."
    ));

    panel.append(closeBtn, head, form);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
    document.body.style.overflow = 'hidden';

    // Clicking the backdrop (not the panel) closes the modal.
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('keydown', onKeydown);

    WM.ui.initCharCounters(form);
    document.getElementById('name').focus();

    // Validation mirrors src/routes/enquiries.routes.js.
    WM.validation.bindForm(
      form,
      {
        name: [{ rule: 'required' }, { rule: 'minLength', param: 2 }, { rule: 'maxLength', param: 80 }],
        email: [{ rule: 'required' }, { rule: 'email' }],
        phone: [{ rule: 'required' }, { rule: 'phone' }],
        message: [
          { rule: 'required' },
          { rule: 'minLength', param: 10, message: 'Please write at least 10 characters.' },
          { rule: 'maxLength', param: 500 }
        ]
      },
      async (values) => {
        WM.ui.setButtonLoading(submit, true);
        try {
          const response = await WM.api.post('/api/enquiries', {
            vehicle_id: String(vehicle.id),
            name: values.name,
            email: values.email,
            phone: values.phone,
            message: values.message
          });
          close();
          WM.ui.toast(response.message || 'Your enquiry has been sent.', 'success');
        } catch (error) {
          WM.ui.toast(error.message || 'Your enquiry could not be sent.', 'danger');
        } finally {
          WM.ui.setButtonLoading(submit, false);
        }
      }
    );
  }

  return { open, close };
})();
