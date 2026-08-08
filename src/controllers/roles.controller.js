'use strict';

/**
 * Role management endpoints (super_admin only — enforced in routes).
 *
 * Roles are labels only: no permissions are attached. Safeguards prevent
 * locking the owner out or orphaning admin accounts.
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const roleModel = require('../models/role.model');

/** Builds a URL-safe slug from a role name. */
function slugify(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/** GET /api/admin/roles */
const list = asyncHandler(async (req, res) => {
  const roles = await roleModel.findAll();
  res.json({ status: 'success', data: roles });
});

/** GET /api/admin/roles/active — for the user form dropdown. */
const listActive = asyncHandler(async (req, res) => {
  const roles = await roleModel.findActive();
  res.json({ status: 'success', data: roles });
});

/** POST /api/admin/roles */
const create = asyncHandler(async (req, res) => {
  const name = String(req.body.name).trim();
  const slug = slugify(name);

  if (!slug) throw new ApiError(400, 'Please enter a valid role name.');

  const existing = await roleModel.findBySlug(slug);
  if (existing) throw new ApiError(409, 'A role with that name already exists.');

  const id = await roleModel.create({
    name,
    slug,
    description: String(req.body.description || '').trim() || null,
    is_active: ['1', 'true', 'on', true].includes(req.body.is_active) ? 1 : 0
  });

  res.status(201).json({ status: 'success', data: { id }, message: 'Role created.' });
});

/** PUT /api/admin/roles/:id */
const update = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid role id.');

  const role = await roleModel.findById(id);
  if (!role) throw new ApiError(404, 'Role not found.');

  const isActive = ['1', 'true', 'on', true].includes(req.body.is_active) ? 1 : 0;

  // SAFEGUARD: the Super Admin role must always stay usable.
  if (role.is_system && !isActive) {
    throw new ApiError(400, 'The Super Admin role cannot be deactivated.');
  }

  await roleModel.update(id, {
    name: String(req.body.name).trim(),
    description: String(req.body.description || '').trim() || null,
    is_active: role.is_system ? 1 : isActive
  });

  res.json({ status: 'success', message: 'Role updated.' });
});

/** PATCH /api/admin/roles/:id/status */
const toggleStatus = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid role id.');

  const role = await roleModel.findById(id);
  if (!role) throw new ApiError(404, 'Role not found.');

  if (role.is_system) {
    throw new ApiError(400, 'The Super Admin role cannot be deactivated.');
  }

  const next = role.is_active ? 0 : 1;
  await roleModel.update(id, {
    name: role.name,
    description: role.description,
    is_active: next
  });

  res.json({
    status: 'success',
    data: { is_active: next },
    message: next ? 'Role activated.' : 'Role deactivated.'
  });
});

/** DELETE /api/admin/roles/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid role id.');

  const role = await roleModel.findById(id);
  if (!role) throw new ApiError(404, 'Role not found.');

  // SAFEGUARD: never remove the privileged role.
  if (role.is_system) {
    throw new ApiError(400, 'The Super Admin role is protected and cannot be deleted.');
  }

  // SAFEGUARD: a role in use would orphan those accounts. The database also
  // enforces this via ON DELETE RESTRICT; this check gives a clear message.
  const inUse = await roleModel.countUsers(id);
  if (inUse > 0) {
    throw new ApiError(
      400,
      `This role is assigned to ${inUse} admin user${inUse === 1 ? '' : 's'}. ` +
      'Reassign them before deleting it.'
    );
  }

  await roleModel.remove(id);
  res.json({ status: 'success', message: 'Role deleted.' });
});

module.exports = { list, listActive, create, update, toggleStatus, remove };
