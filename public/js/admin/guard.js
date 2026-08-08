/**
 * WheelMart — Admin page guard.
 * Every admin page loads this FIRST: verifies the session via
 * GET /api/auth/me; unauthenticated visitors are redirected to login.
 * Also hides super_admin-only navigation for regular admins.
 */

window.WM = window.WM || {};

/** Resolves with the current admin object; redirects on 401. */
WM.adminReady = WM.api
  .get('/api/auth/me')
  .then((response) => {
    WM.admin = response.data;
    return response.data;
  })
  .catch(() => {
    window.location.replace('../login.html');
    return new Promise(() => {}); // never resolves — page init is skipped
  });

document.addEventListener('DOMContentLoaded', () => {
  WM.adminReady.then((admin) => {
    document.querySelectorAll('[data-requires="super_admin"]').forEach((el) => {
      if (admin.role !== 'super_admin') el.remove();
    });

    const chip = document.getElementById('adminUserChip');
    if (chip) {
      const strong = WM.utils.el('strong', '', admin.name || admin.username);
      const roleTag = WM.utils.el('span', 'role-tag', admin.role === 'super_admin' ? 'Super Admin' : 'Admin');
      chip.append(strong, roleTag);
    }
  });
});
