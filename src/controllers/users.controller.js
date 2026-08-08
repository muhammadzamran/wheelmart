'use strict';

/**
 * Admin user management endpoints (super_admin only — enforced in routes).
 *
 * Roles are assigned as labels; there is no permission system by design.
 * Several safeguards prevent the owner locking themselves out.
 */

const bcrypt = require('bcryptjs');

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const adminModel = require('../models/admin.model');
const roleModel = require('../models/role.model');
const { teamPublicPathFor, deleteTeamFile } = require('../middleware/upload.middleware');

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  let limit = parseInt(query.limit, 10) || 15;
  limit = Math.min(Math.max(limit, 1), 50);
  return { page, limit };
}

/** Resolves and validates the submitted role. */
async function resolveRole(roleId) {
  const id = parseInt(roleId, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Please choose a role.');

  const role = await roleModel.findById(id);
  if (!role) throw new ApiError(400, 'That role no longer exists.');
  if (!role.is_active) throw new ApiError(400, 'That role is inactive and cannot be assigned.');

  return role;
}

/** Shared password checks for create and edit. */
function validatePassword(password, confirm) {
  if (password.length < 8) {
    throw new ApiError(400, 'The password must be at least 8 characters.');
  }
  if (password !== confirm) {
    throw new ApiError(400, 'The passwords do not match.');
  }
}

/** GET /api/admin/users */
const list = asyncHandler(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  const roleId = parseInt(req.query.role_id, 10);

  const { rows, total } = await adminModel.findPaginated({
    search: String(req.query.q || '').trim().slice(0, 80),
    roleId: Number.isFinite(roleId) ? roleId : undefined,
    status: String(req.query.status || '').trim(),
    sort: String(req.query.sort || '').trim(),
    dir: String(req.query.dir || '').trim(),
    page,
    limit
  });

  res.json({
    status: 'success',
    data: {
      users: rows,
      currentAdminId: req.session.adminId,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
    }
  });
});

/** GET /api/admin/users/:id */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid admin id.');

  const user = await adminModel.findById(id);
  if (!user) throw new ApiError(404, 'Admin account not found.');

  res.json({ status: 'success', data: user });
});

/** POST /api/admin/users */
const create = asyncHandler(async (req, res) => {
  const username = String(req.body.username).trim();
  const password = String(req.body.password || '');
  const confirm = String(req.body.confirm_password || '');

  validatePassword(password, confirm);

  if (await adminModel.usernameTaken(username, null)) {
    throw new ApiError(409, 'That username is already taken.');
  }

  const role = await resolveRole(req.body.role_id);
  const passwordHash = await bcrypt.hash(password, 12);

  const id = await adminModel.create({
    fullName: String(req.body.full_name).trim(),
    username,
    email: String(req.body.email || '').trim() || null,
    phone: String(req.body.phone || '').trim() || null,
    passwordHash,
    roleSlug: role.slug === 'super_admin' ? 'super_admin' : 'admin',
    roleId: role.id,
    status: req.body.status === 'inactive' ? 'inactive' : 'active'
  });

  res.status(201).json({ status: 'success', data: { id }, message: 'Admin account created.' });
});

/** PUT /api/admin/users/:id */
const update = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid admin id.');

  const target = await adminModel.findById(id);
  if (!target) throw new ApiError(404, 'Admin account not found.');

  const username = String(req.body.username).trim();
  if (await adminModel.usernameTaken(username, id)) {
    throw new ApiError(409, 'That username is already taken.');
  }

  const role = await resolveRole(req.body.role_id);
  const status = req.body.status === 'inactive' ? 'inactive' : 'active';
  const isSelf = id === req.session.adminId;

  // SAFEGUARD: never let an admin strip their own access.
  if (isSelf && status === 'inactive') {
    throw new ApiError(400, 'You cannot deactivate your own account.');
  }
  if (isSelf && target.role === 'super_admin' && role.slug !== 'super_admin') {
    throw new ApiError(400, 'You cannot change your own role away from Super Admin.');
  }

  // SAFEGUARD: keep at least one usable super admin at all times.
  const losingSuper = target.role === 'super_admin'
    && (role.slug !== 'super_admin' || status === 'inactive');
  if (losingSuper && target.status === 'active') {
    const activeSupers = await adminModel.countActiveSuperAdmins();
    if (activeSupers <= 1) {
      throw new ApiError(400, 'This is the last active super admin — the account must stay active.');
    }
  }

  await adminModel.update(id, {
    fullName: String(req.body.full_name).trim(),
    username,
    email: String(req.body.email || '').trim() || null,
    phone: String(req.body.phone || '').trim() || null,
    roleSlug: role.slug === 'super_admin' ? 'super_admin' : 'admin',
    roleId: role.id,
    status
  });

  // Password is optional on edit — blank means "leave it unchanged".
  const password = String(req.body.password || '');
  if (password) {
    validatePassword(password, String(req.body.confirm_password || ''));
    await adminModel.updatePassword(id, await bcrypt.hash(password, 12));
  }

  res.json({ status: 'success', message: 'Admin account updated.' });
});

/** PATCH /api/admin/users/:id/status */
const toggleStatus = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid admin id.');

  if (id === req.session.adminId) {
    throw new ApiError(400, 'You cannot change your own account status.');
  }

  const target = await adminModel.findById(id);
  if (!target) throw new ApiError(404, 'Admin account not found.');

  const next = target.status === 'active' ? 'inactive' : 'active';

  if (next === 'inactive' && target.role === 'super_admin') {
    const activeSupers = await adminModel.countActiveSuperAdmins();
    if (activeSupers <= 1) {
      throw new ApiError(400, 'Cannot deactivate the last active super admin.');
    }
  }

  await adminModel.setStatus(id, next);
  res.json({
    status: 'success',
    data: { status: next },
    message: next === 'active' ? 'Account activated.' : 'Account deactivated.'
  });
});

/** POST /api/admin/users/:id/photo  (multipart: photo) */
const uploadPhoto = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid admin id.');

  const target = await adminModel.findById(id);
  if (!target) throw new ApiError(404, 'Admin account not found.');
  if (!req.file) throw new ApiError(400, 'Please choose a photo to upload.');

  const newPath = teamPublicPathFor(req.file.filename);
  await adminModel.setPhoto(id, newPath);

  // Replacing removes the old file so uploads never accumulate.
  if (target.photo && target.photo !== newPath) deleteTeamFile(target.photo);

  res.status(201).json({ status: 'success', data: { photo: newPath }, message: 'Photo updated.' });
});

/** DELETE /api/admin/users/:id/photo */
const removePhoto = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid admin id.');

  const target = await adminModel.findById(id);
  if (!target) throw new ApiError(404, 'Admin account not found.');

  if (target.photo) {
    await adminModel.setPhoto(id, null);
    deleteTeamFile(target.photo);
  }

  res.json({ status: 'success', message: 'Photo removed.' });
});

/** DELETE /api/admin/users/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid admin id.');

  if (id === req.session.adminId) {
    throw new ApiError(400, 'You cannot delete your own account.');
  }

  const target = await adminModel.findById(id);
  if (!target) throw new ApiError(404, 'Admin account not found.');

  if (target.role === 'super_admin') {
    const superCount = await adminModel.countByRole('super_admin');
    if (superCount <= 1) {
      throw new ApiError(400, 'Cannot delete the last super admin.');
    }
  }

  await adminModel.remove(id);
  deleteTeamFile(target.photo);

  res.json({ status: 'success', message: 'Admin account deleted.' });
});

module.exports = {
  list, detail, create, update, toggleStatus, uploadPhoto, removePhoto, remove
};
