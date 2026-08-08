/**
 * WheelMart — UI primitives.
 * Toast notifications, loading regions, empty/error states, the delete
 * confirmation dialog, character counters and scroll-reveal animations.
 * Built once — reused by every page (no duplication).
 */

window.WM = window.WM || {};

WM.ui = (function () {
  'use strict';

  const utils = WM.utils;
  const TOAST_DURATION = 4000;

  /* ── Toast notifications ─────────────────────────────────── */

  /** Returns (and lazily creates) the toast region element. */
  function getRegion() {
    let region = document.querySelector('.toast-region');
    if (!region) {
      region = utils.el('div', 'toast-region');
      region.setAttribute('role', 'status');
      region.setAttribute('aria-live', 'polite');
      document.body.appendChild(region);
    }
    return region;
  }

  /**
   * Shows a toast notification.
   * @param {string} message
   * @param {'success'|'danger'|'warning'|'info'} [type]
   */
  function toast(message, type = 'info') {
    const iconName = type === 'success' ? 'check' : type === 'info' ? 'info' : 'alert';

    const toastEl = utils.el('div', `toast toast--${type}`);

    const iconWrap = utils.el('span', 'toast__icon');
    iconWrap.innerHTML = utils.icon(iconName); // trusted static icon markup

    const msg = utils.el('p', 'toast__message', message);

    const close = utils.el('button', 'toast__close');
    close.type = 'button';
    close.setAttribute('aria-label', 'Dismiss notification');
    close.innerHTML = utils.icon('close');
    close.addEventListener('click', () => dismiss());

    toastEl.append(iconWrap, msg, close);
    getRegion().appendChild(toastEl);

    const timer = setTimeout(dismiss, TOAST_DURATION);

    function dismiss() {
      clearTimeout(timer);
      toastEl.classList.add('is-leaving');
      toastEl.addEventListener('animationend', () => toastEl.remove(), { once: true });
    }
  }

  /* ── Loading / empty / error regions ─────────────────────── */

  /**
   * Renders a centered loading spinner inside a container.
   * @param {HTMLElement} container
   * @param {string} [label]
   */
  function showLoading(container, label = 'Loading…') {
    container.innerHTML = '';
    const region = utils.el('div', 'loading-region');
    const spinner = utils.el('div', 'spinner');
    spinner.setAttribute('role', 'status');
    const text = utils.el('p', '', label);
    region.append(spinner, text);
    container.appendChild(region);
  }

  /**
   * Renders the shared empty-state panel.
   * @param {HTMLElement} container
   * @param {{title: string, text: string, icon?: string, actionText?: string, onAction?: Function}} config
   */
  function showEmpty(container, config) {
    container.innerHTML = '';
    const panel = utils.el('div', 'state-panel');

    const iconWrap = utils.el('div', 'state-panel__icon');
    iconWrap.innerHTML = utils.icon(config.icon || 'car');

    panel.append(iconWrap, utils.el('h3', '', config.title), utils.el('p', '', config.text));

    if (config.actionText && config.onAction) {
      const button = utils.el('button', 'btn btn--ghost btn--sm', config.actionText);
      button.type = 'button';
      button.addEventListener('click', config.onAction);
      panel.appendChild(button);
    }

    container.appendChild(panel);
  }

  /**
   * Renders an error-state panel with an optional retry button.
   * @param {HTMLElement} container
   * @param {{text?: string, onRetry?: Function}} [config]
   */
  function showError(container, config = {}) {
    container.innerHTML = '';
    const panel = utils.el('div', 'state-panel');

    const iconWrap = utils.el('div', 'state-panel__icon');
    iconWrap.innerHTML = utils.icon('alert');

    panel.append(
      iconWrap,
      utils.el('h3', '', 'Something went wrong'),
      utils.el('p', '', config.text || 'We could not load this content. Please try again.')
    );

    if (config.onRetry) {
      const retry = utils.el('button', 'btn btn--primary btn--sm', 'Try again');
      retry.type = 'button';
      retry.addEventListener('click', config.onRetry);
      panel.appendChild(retry);
    }

    container.appendChild(panel);
  }

  /* ── Confirmation dialog (delete confirmations) ──────────── */

  /**
   * Opens a confirmation dialog and resolves true (confirm) / false (cancel).
   * @param {{title: string, message: string, confirmText?: string}} config
   * @returns {Promise<boolean>}
   */
  function confirm(config) {
    return new Promise((resolve) => {
      const overlay = utils.el('div', 'modal-overlay');
      const panel = utils.el('div', 'modal-panel');
      panel.setAttribute('role', 'alertdialog');
      panel.setAttribute('aria-modal', 'true');

      const iconWrap = utils.el('div', 'modal-panel__icon');
      iconWrap.innerHTML = utils.icon('trash');

      panel.append(
        iconWrap,
        utils.el('h3', '', config.title || 'Are you sure?'),
        utils.el('p', '', config.message || 'This action cannot be undone.')
      );

      const actions = utils.el('div', 'modal-panel__actions');
      const cancelBtn = utils.el('button', 'btn btn--ghost', 'Cancel');
      const confirmBtn = utils.el('button', 'btn btn--danger', config.confirmText || 'Delete');
      actions.append(cancelBtn, confirmBtn);
      panel.appendChild(actions);
      overlay.appendChild(panel);
      document.body.appendChild(overlay);
      overlay.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      confirmBtn.focus();

      function close(result) {
        document.removeEventListener('keydown', onKeydown);
        document.body.style.overflow = '';
        overlay.remove();
        resolve(result);
      }

      function onKeydown(event) {
        if (event.key === 'Escape') close(false);
      }

      cancelBtn.addEventListener('click', () => close(false));
      confirmBtn.addEventListener('click', () => close(true));
      overlay.addEventListener('click', (event) => {
        if (event.target === overlay) close(false);
      });
      document.addEventListener('keydown', onKeydown);
    });
  }

  /* ── Character counters ──────────────────────────────────── */

  /**
   * Attaches live counters to every textarea/input with [data-maxlength]
   * inside a scope. Expects a sibling .char-counter element in .form-hint-row.
   * @param {ParentNode} [scope]
   */
  function initCharCounters(scope = document) {
    scope.querySelectorAll('[data-maxlength]').forEach((field) => {
      const max = parseInt(field.getAttribute('data-maxlength'), 10);
      const counter = field.closest('.form-group')?.querySelector('.char-counter');
      if (!counter || Number.isNaN(max)) return;

      const update = () => {
        counter.textContent = `${field.value.length} / ${max}`;
        counter.classList.toggle('is-over', field.value.length > max);
      };

      field.addEventListener('input', update);
      update();
    });
  }

  /* ── Scroll-reveal animations ────────────────────────────── */

  /** Activates fade-up reveals for .reveal elements as they enter view. */
  function initReveals() {
    const items = document.querySelectorAll('.reveal');
    if (!items.length) return;

    if (!('IntersectionObserver' in window)) {
      items.forEach((item) => item.classList.add('is-visible'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );

    items.forEach((item) => observer.observe(item));
  }

  /** Sets a button into a loading state. */
  function setButtonLoading(button, isLoading) {
    if (!button) return;
    button.classList.toggle('is-loading', isLoading);
    button.disabled = isLoading;
  }

  return {
    toast,
    showLoading,
    showEmpty,
    showError,
    confirm,
    initCharCounters,
    initReveals,
    setButtonLoading
  };
})();

document.addEventListener('DOMContentLoaded', () => {
  WM.ui.initCharCounters();
  WM.ui.initReveals();
});
