/**
 * WheelMart — Error pages (404 / 500) behavior.
 * Wires the reload button on the 500 page (external JS only, no inline handlers).
 */

document.addEventListener('DOMContentLoaded', function () {
  'use strict';

  var reloadButton = document.getElementById('reloadButton');
  if (reloadButton) {
    reloadButton.addEventListener('click', function () {
      window.location.reload();
    });
  }
});
