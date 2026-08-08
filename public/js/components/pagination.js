/**
 * WheelMart — Pagination component.
 * Renders Prev / page numbers / Next; hides itself when there is one page.
 */

window.WM = window.WM || {};

WM.pagination = (function () {
  'use strict';

  const utils = WM.utils;

  /**
   * Renders pagination controls into a container.
   * @param {HTMLElement} container
   * @param {{page: number, totalPages: number, onChange: (page:number)=>void}} config
   */
  function render(container, config) {
    container.innerHTML = '';
    const { page, totalPages, onChange } = config;

    if (totalPages <= 1) return;

    const nav = utils.el('nav', 'pagination');
    nav.setAttribute('aria-label', 'Pagination');

    const makeButton = (label, targetPage, { active = false, disabled = false, ariaLabel } = {}) => {
      const button = utils.el('button', active ? 'is-active' : '', label);
      button.type = 'button';
      if (ariaLabel) button.setAttribute('aria-label', ariaLabel);
      if (active) button.setAttribute('aria-current', 'page');
      button.disabled = disabled;
      if (!disabled && !active) {
        button.addEventListener('click', () => onChange(targetPage));
      }
      return button;
    };

    nav.appendChild(makeButton('‹', page - 1, { disabled: page <= 1, ariaLabel: 'Previous page' }));

    // Window of up to 5 page numbers around the current page.
    const windowSize = 5;
    let start = Math.max(1, page - Math.floor(windowSize / 2));
    const end = Math.min(totalPages, start + windowSize - 1);
    start = Math.max(1, end - windowSize + 1);

    for (let i = start; i <= end; i += 1) {
      nav.appendChild(makeButton(String(i), i, { active: i === page, ariaLabel: `Page ${i}` }));
    }

    nav.appendChild(makeButton('›', page + 1, { disabled: page >= totalPages, ariaLabel: 'Next page' }));

    container.appendChild(nav);
  }

  return { render };
})();
