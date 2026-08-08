/**
 * WheelMart — Client-side validation.
 * Declarative per-field rules with friendly inline error messages.
 * Server-side validation (Phase 5) repeats every rule — the client only
 * improves UX, it never replaces server checks.
 */

window.WM = window.WM || {};

WM.validation = (function () {
  'use strict';

  const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /**
   * Phone numbers: accepts local Pakistani formats (03XX XXXXXXX,
   * 0XX-XXXXXXX) and international ones (+92 3XX XXXXXXX). Spaces,
   * dashes, dots and brackets are allowed as separators and stripped
   * before the digit count is checked.
   */
  const PHONE_ALLOWED_CHARS = /^[+\d\s().-]+$/;

  /** Rule implementations: each returns an error string or '' when valid. */
  const rules = {
    required: (value) => (value.trim() === '' ? 'This field is required.' : ''),

    email: (value) =>
      value.trim() !== '' && !EMAIL_PATTERN.test(value.trim())
        ? 'Please enter a valid email address.'
        : '',

    minLength: (value, limit) =>
      value.trim() !== '' && value.trim().length < limit
        ? `Please enter at least ${limit} characters.`
        : '',

    maxLength: (value, limit) =>
      value.length > limit ? `Please keep this under ${limit} characters.` : '',

    /** Accepts a full URL or a bare domain; the server adds https://. */
    url: (value) => {
      const raw = value.trim();
      if (raw === '') return '';
      const ok = /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}([/?#][^\s]*)?$/i.test(raw);
      if (!ok) return 'Please enter a valid link (e.g. linkedin.com/in/yourname).';
      if (raw.length > 255) return 'That link is too long.';
      return '';
    },

    phone: (value) => {
      const raw = value.trim();
      if (raw === '') return '';
      if (!PHONE_ALLOWED_CHARS.test(raw)) {
        return 'Please enter a valid phone number (digits, spaces, + and - only).';
      }
      // Count digits only; a leading "+" is a prefix, not a digit.
      const digits = raw.replace(/\D/g, '');
      if (digits.length < 10 || digits.length > 15) {
        return 'Please enter a valid phone number (10–15 digits).';
      }
      return '';
    },

    number: (value) =>
      value.trim() !== '' && !/^\d+$/.test(value.trim()) ? 'Please enter a whole number.' : '',

    range: (value, [min, max]) => {
      if (value.trim() === '') return '';
      const num = Number(value);
      if (!Number.isFinite(num)) return 'Please enter a valid number.';
      if (num < min || num > max) return `Please enter a value between ${min} and ${max}.`;
      return '';
    }
  };

  /**
   * Validates one field against its rule list and renders the error message.
   * @param {HTMLInputElement|HTMLTextAreaElement|HTMLSelectElement} field
   * @param {Array<{rule: string, param?: any, message?: string}>} fieldRules
   * @returns {boolean} true when valid
   */
  function validateField(field, fieldRules) {
    const group = field.closest('.form-group');
    const errorEl = group ? group.querySelector('.form-error') : null;
    let message = '';

    for (const { rule, param, message: customMessage } of fieldRules) {
      const check = rules[rule];
      if (!check) continue;
      message = check(field.value, param);
      if (message) {
        message = customMessage || message;
        break;
      }
    }

    if (group) group.classList.toggle('has-error', Boolean(message));
    if (errorEl) errorEl.textContent = message;
    return !message;
  }

  /**
   * Binds live validation to a form.
   * @param {HTMLFormElement} form
   * @param {Object<string, Array>} schema - map of field name → rule list
   * @param {Function} onValidSubmit - receives the form values object
   */
  function bindForm(form, schema, onValidSubmit) {
    const fields = {};

    Object.keys(schema).forEach((name) => {
      const field = form.querySelector(`[name="${name}"]`);
      if (!field) return;
      fields[name] = field;

      // Validate as the user leaves the field, clear as they fix it.
      field.addEventListener('blur', () => validateField(field, schema[name]));
      field.addEventListener('input', () => {
        const group = field.closest('.form-group');
        if (group && group.classList.contains('has-error')) {
          validateField(field, schema[name]);
        }
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      let firstInvalid = null;
      let allValid = true;

      Object.keys(schema).forEach((name) => {
        const field = fields[name];
        if (!field) return;
        const valid = validateField(field, schema[name]);
        if (!valid && !firstInvalid) firstInvalid = field;
        allValid = allValid && valid;
      });

      if (!allValid) {
        firstInvalid.focus();
        return;
      }

      const values = {};
      Object.keys(fields).forEach((name) => {
        values[name] = fields[name].value.trim();
      });
      onValidSubmit(values);
    });
  }

  return { bindForm, validateField, rules };
})();
