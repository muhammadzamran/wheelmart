'use strict';

/**
 * Declarative server-side validation.
 *
 * Usage in a route:
 *   router.post('/', validate({
 *     email: [{ rule: 'required' }, { rule: 'email' }],
 *     name:  [{ rule: 'required' }, { rule: 'minLength', param: 2 }],
 *   }), controller.create);
 *
 * Every rule mirrors the client-side validators (core/validation.js).
 * The client improves UX; THIS is the enforcement point.
 */

const ApiError = require('../utils/apiError');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Mirrors the client rule in public/js/core/validation.js: separators are
// allowed, and the digit count (ignoring "+" and separators) must be 10-15.
const PHONE_ALLOWED_CHARS = /^[+\d\s().-]+$/;

/**
 * Rule implementations — return true when the value passes.
 *
 * CONVENTION: only `required` enforces presence. Every other rule treats an
 * empty value as valid, so an optional field left blank never fails. This
 * mirrors the client rules in public/js/core/validation.js exactly.
 */
const checks = {
  required: (value) => value.trim() !== '',
  email: (value) => value.trim() === '' || EMAIL_PATTERN.test(value.trim()),
  minLength: (value, limit) => value.trim() === '' || value.trim().length >= limit,
  maxLength: (value, limit) => value.length <= limit,
  number: (value) => value.trim() === '' || /^\d+$/.test(value.trim()),
  // Accepts a full URL or a bare domain (the controller adds https://).
  url: (value) => {
    const text = value.trim();
    if (text === '') return true;
    return /^(https?:\/\/)?[\w.-]+\.[a-z]{2,}([/?#][^\s]*)?$/i.test(text) && text.length <= 255;
  },
  phone: (value) => {
    const raw = value.trim();
    if (raw === '') return true;
    if (!PHONE_ALLOWED_CHARS.test(raw)) return false;
    const digits = raw.replace(/\D/g, '');
    return digits.length >= 10 && digits.length <= 15;
  },
  username: (value) => value.trim() === '' || /^[a-zA-Z0-9_.-]{3,40}$/.test(value.trim()),
  range: (value, [min, max]) => {
    if (String(value).trim() === '') return true;
    const num = Number(value);
    return Number.isFinite(num) && num >= min && num <= max;
  },
  inList: (value, list) => list.includes(value.trim())
};

const DEFAULT_MESSAGES = {
  required: 'This field is required.',
  email: 'Please enter a valid email address.',
  minLength: 'Value is too short.',
  maxLength: 'Value is too long.',
  number: 'Please enter a whole number.',
  phone: 'Please enter a valid phone number (10-15 digits).',
  url: 'Please enter a valid link (for example linkedin.com/in/yourname).',
  username: 'Usernames are 3-40 characters: letters, numbers, dot, dash, underscore.',
  range: 'Value is out of range.',
  inList: 'Please choose a valid option.'
};

/**
 * Builds a validation middleware from a schema.
 * @param {Object<string, Array<{rule:string, param?:any, message?:string}>>} schema
 * @returns {Function} express middleware
 */
function validate(schema) {
  return (req, res, next) => {
    const body = req.body || {};
    const errors = {};

    for (const [field, rules] of Object.entries(schema)) {
      const value = String(body[field] ?? '');

      for (const { rule, param, message } of rules) {
        const check = checks[rule];
        if (!check) continue; // unknown rules are programmer errors; skip safely

        if (!check(value, param)) {
          errors[field] = message || DEFAULT_MESSAGES[rule] || 'Invalid value.';
          break;
        }
      }
    }

    if (Object.keys(errors).length > 0) {
      return next(new ApiError(400, 'Validation failed. Please check the highlighted fields.', errors));
    }

    next();
  };
}

module.exports = { validate };
