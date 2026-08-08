/**
 * WheelMart — Admin login page behavior.
 * Client-side validation, show/hide password, POST /api/auth/login and
 * redirect into the admin dashboard on success.
 */

(function () {
  'use strict';

  function initPasswordToggle() {
    const toggle = document.getElementById('passwordToggle');
    const passwordField = document.getElementById('password');
    if (!toggle || !passwordField) return;

    toggle.addEventListener('click', () => {
      const isHidden = passwordField.type === 'password';
      passwordField.type = isHidden ? 'text' : 'password';
      toggle.innerHTML = WM.utils.icon(isHidden ? 'eyeOff' : 'eye');
      toggle.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
    });
  }

  function init() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    initPasswordToggle();

    const submitButton = form.querySelector('button[type="submit"]');

    WM.validation.bindForm(
      form,
      {
        username: [{ rule: 'required', message: 'Please enter your username.' }],
        password: [
          { rule: 'required', message: 'Please enter your password.' },
          { rule: 'minLength', param: 6, message: 'Passwords are at least 6 characters.' }
        ]
      },
      async (values) => {
        WM.ui.setButtonLoading(submitButton, true);

        try {
          await WM.api.post('/api/auth/login', values);
          WM.ui.toast('Login successful — welcome back!', 'success');
          window.location.href = 'admin/index.html';
        } catch (error) {
          WM.ui.toast(
            error.status === 401
              ? 'Invalid username or password.'
              : error.message || 'Login failed. Please try again.',
            'danger'
          );
        } finally {
          WM.ui.setButtonLoading(submitButton, false);
        }
      }
    );
  }

  document.addEventListener('DOMContentLoaded', init);
})();
