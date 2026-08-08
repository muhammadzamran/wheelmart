/**
 * WheelMart — Responsive navbar behavior.
 * Handles the mobile menu toggle and closes the menu on navigation/resize.
 */

window.WM = window.WM || {};

WM.navbar = (function () {
  'use strict';

  function init() {
    const toggle = document.querySelector('.navbar__toggle');
    const menu = document.querySelector('.navbar__menu');
    if (!toggle || !menu) return;

    toggle.addEventListener('click', () => {
      const isOpen = menu.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(isOpen));
    });

    // Close the menu when a link inside it is clicked.
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a')) {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });

    // Reset state when returning to desktop widths.
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1024) {
        menu.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  return { init };
})();

document.addEventListener('DOMContentLoaded', WM.navbar.init);
