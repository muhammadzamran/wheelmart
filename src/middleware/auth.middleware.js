'use strict';

/**
 * Session guards for protected routes.
 * Session shape (set by the login controller in Phase 7):
 *   req.session.adminId, req.session.adminUsername, req.session.adminRole
 */

const ApiError = require('../utils/apiError');

/** Requires any authenticated admin. */
function requireAuth(req, res, next) {
  if (req.session && req.session.adminId) {
    return next();
  }
  next(new ApiError(401, 'Authentication required.'));
}

/** Requires the super_admin role (admin user management). */
function requireSuperAdmin(req, res, next) {
  if (req.session && req.session.adminRole === 'super_admin') {
    return next();
  }
  next(new ApiError(403, 'Super admin privileges required.'));
}

module.exports = { requireAuth, requireSuperAdmin };
