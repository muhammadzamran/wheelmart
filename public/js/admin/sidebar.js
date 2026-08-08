/**
 * WheelMart — Admin sidebar behavior: responsive drawer, active link,
 * logout action and the unread-messages badge.
 */

WM.sidebar = (function () {
  'use strict';

  function initDrawer() {
    const sidebar = document.getElementById('adminSidebar');
    const overlay = document.getElementById('adminOverlay');
    const toggle = document.getElementById('sidebarToggle');
    if (!sidebar || !overlay || !toggle) return;

    const setOpen = (open) => {
      sidebar.classList.toggle('is-open', open);
      overlay.classList.toggle('is-visible', open);
      toggle.setAttribute('aria-expanded', String(open));
    };

    toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('is-open')));
    overlay.addEventListener('click', () => setOpen(false));
    window.addEventListener('resize', () => {
      if (window.innerWidth > 1024) setOpen(false);
    });
  }

  function initActiveLink() {
    const current = window.location.pathname.split('/').pop() || 'index.html';
    document.querySelectorAll('.admin-nav a').forEach((link) => {
      if (link.getAttribute('href') === current) {
        link.classList.add('is-active');
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  function initLogout() {
    const button = document.getElementById('adminLogout');
    if (!button) return;

    button.addEventListener('click', async (event) => {
      event.preventDefault();
      try {
        await WM.api.post('/api/auth/logout');
      } catch (error) {
        /* session may already be gone — redirect anyway */
      }
      window.location.href = '../login.html';
    });
  }

  function initUnreadBadge() {
    const badge = document.getElementById('unreadBadge');
    if (!badge) return;

    WM.api
      .get('/api/admin/stats')
      .then((response) => {
        const unread = response.data.unread || 0;
        if (unread > 0) badge.textContent = String(unread);
        else badge.remove();
      })
      .catch(() => badge.remove());
  }

  return {
    init() {
      initDrawer();
      initActiveLink();
      initLogout();
      initUnreadBadge();
    }
  };
})();

document.addEventListener('DOMContentLoaded', WM.sidebar.init);
