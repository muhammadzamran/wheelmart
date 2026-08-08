'use strict';

/**
 * Authentication endpoints: login (bcrypt + session regeneration),
 * logout, me. Session store is MySQL-backed; login is rate-limited
 * in auth.routes.
 */

const bcrypt = require('bcryptjs');

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const adminModel = require('../models/admin.model');
const env = require('../config/env');

/** Shape of the authenticated-admin payload returned to the client. */
function publicAdmin(sessionData) {
  return {
    id: sessionData.adminId,
    name: sessionData.adminName,
    username: sessionData.adminUsername,
    role: sessionData.adminRole
  };
}

/** POST /api/auth/login — body pre-validated, rate-limited upstream. */
const login = asyncHandler(async (req, res) => {
  const { username, password } = req.body;

  const admin = await adminModel.findByUsername(username);

  // Same generic error whether the username or the password is wrong —
  // never reveal which one failed.
  if (!admin) {
    throw new ApiError(401, 'Invalid username or password.');
  }

  const passwordMatches = await bcrypt.compare(password, admin.password_hash);
  if (!passwordMatches) {
    throw new ApiError(401, 'Invalid username or password.');
  }

  // Session-fixation protection: brand-new session id on every login.
  await new Promise((resolve, reject) => {
    req.session.regenerate((regenerateError) =>
      regenerateError ? reject(regenerateError) : resolve()
    );
  });

  // Establish the authenticated session.
  // Deactivated accounts must not be able to sign in. The message stays
  // deliberately vague so it cannot be used to probe for valid usernames.
  if (admin.status === 'inactive') {
    throw new ApiError(401, 'Invalid username or password.');
  }

  // Record the sign-in for the admin users list.
  adminModel.touchLastLogin(admin.id).catch(() => {
    /* Never block a successful login on this bookkeeping write. */
  });

  req.session.adminId = admin.id;
  req.session.adminName = admin.name;
  req.session.adminUsername = admin.username;
  req.session.adminRole = admin.role;

  res.json({ status: 'success', data: publicAdmin(req.session) });
});

/** POST /api/auth/logout — destroys the session and clears the cookie. */
const logout = asyncHandler(async (req, res, next) => {
  if (!req.session) {
    return res.json({ status: 'success', message: 'Logged out.' });
  }

  req.session.destroy((destroyError) => {
    if (destroyError) {
      return next(new ApiError(500, 'Logout failed. Please try again.'));
    }
    res.clearCookie(env.sessionCookieName);
    res.json({ status: 'success', message: 'Logged out.' });
  });
});

/** GET /api/auth/me — current admin or 401 (used by the frontend guard). */
const me = asyncHandler(async (req, res) => {
  if (!req.session || !req.session.adminId) {
    throw new ApiError(401, 'Not authenticated.');
  }
  res.json({ status: 'success', data: publicAdmin(req.session) });
});

module.exports = { login, logout, me };
