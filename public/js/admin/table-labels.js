/**
 * WheelMart Admin — responsive table labels.
 *
 * Below 700px the admin tables are restyled as stacked cards (see admin.css).
 * Each cell then shows its column name via `td::before { content: attr(data-label) }`.
 *
 * Rather than hard-coding a label at every cell construction across nine
 * different admin scripts — easy to miss one, and silently wrong if a column
 * is ever reordered — this helper copies each table's own <thead> text onto
 * the matching cells automatically, and re-applies whenever rows are
 * re-rendered.
 *
 * Purely presentational: it adds an attribute and changes no data, no markup
 * structure, and no behaviour. Above 700px the attribute is simply unused.
 */

(function () {
  'use strict';

  /** Reads the visible column names from a table's header row. */
  function headerLabels(table) {
    const head = table.querySelector('thead tr');
    if (!head) return [];
    return Array.from(head.children).map((th) => th.textContent.trim());
  }

  /** Applies data-label to every body cell of one table. */
  function label(table) {
    const labels = headerLabels(table);
    if (!labels.length) return;

    table.querySelectorAll('tbody tr').forEach((row) => {
      // Full-width placeholder rows ("No results…") need no column label.
      if (row.children.length === 1) {
        row.children[0].removeAttribute('data-label');
        return;
      }

      Array.from(row.children).forEach((cell, index) => {
        const text = labels[index];
        if (text) cell.setAttribute('data-label', text);
      });
    });
  }

  function labelAll() {
    document.querySelectorAll('.admin-table').forEach(label);
  }

  function init() {
    labelAll();

    // Admin tables are re-rendered on load, filter, search, sort and paginate.
    // Observing the bodies keeps labels correct without each page having to
    // remember to call anything.
    const observer = new MutationObserver(() => labelAll());

    document.querySelectorAll('.admin-table tbody').forEach((body) => {
      observer.observe(body, { childList: true });
    });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
