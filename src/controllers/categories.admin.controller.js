'use strict';

/**
 * Admin category management.
 *
 * Kept separate from categories.controller.js (the public read endpoint) so
 * the public API stays untouched and minimal.
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const categoryModel = require('../models/category.model');

/** Builds a URL-safe slug from a category name. */
function slugify(name) {
  return String(name)
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 70);
}

/** Normalizes validated body fields into DB-ready values. */
function normalize(body) {
  const sortOrder = parseInt(body.sort_order, 10);

  return {
    name: String(body.name).trim(),
    description: String(body.description || '').trim() || null,
    is_active: ['1', 'true', 'on', true].includes(body.is_active) ? 1 : 0,
    sort_order: Number.isFinite(sortOrder) ? sortOrder : 0
  };
}

/** GET /api/admin/categories — includes inactive, with vehicle counts. */
const list = asyncHandler(async (req, res) => {
  const categories = await categoryModel.findAllAdmin();
  res.json({ status: 'success', data: categories });
});

/** GET /api/admin/categories/:id */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid category id.');

  const category = await categoryModel.findById(id);
  if (!category) throw new ApiError(404, 'Category not found.');

  res.json({ status: 'success', data: category });
});

/** POST /api/admin/categories */
const create = asyncHandler(async (req, res) => {
  const data = normalize(req.body);
  const slug = slugify(data.name);

  if (!slug) throw new ApiError(400, 'Please enter a valid category name.');

  const clash = await categoryModel.findByNameOrSlug(data.name, slug, null);
  if (clash) throw new ApiError(409, 'A category with that name already exists.');

  const id = await categoryModel.create({ ...data, slug });
  res.status(201).json({ status: 'success', data: { id, slug }, message: 'Category created.' });
});

/**
 * PUT /api/admin/categories/:id
 * The slug is intentionally never updated — see category.model.js.
 */
const update = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid category id.');

  const existing = await categoryModel.findById(id);
  if (!existing) throw new ApiError(404, 'Category not found.');

  const data = normalize(req.body);

  // Only the name can clash; the slug stays as it was.
  const clash = await categoryModel.findByNameOrSlug(data.name, existing.slug, id);
  if (clash) throw new ApiError(409, 'Another category already uses that name.');

  await categoryModel.update(id, data);
  res.json({ status: 'success', message: 'Category updated.' });
});

/** PATCH /api/admin/categories/:id/status */
const toggleStatus = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid category id.');

  const category = await categoryModel.findById(id);
  if (!category) throw new ApiError(404, 'Category not found.');

  const next = category.is_active ? 0 : 1;
  await categoryModel.setActive(id, next);

  res.json({
    status: 'success',
    data: { is_active: next },
    message: next
      ? 'Category activated and visible on the website.'
      : 'Category deactivated and hidden from the website.'
  });
});

/**
 * DELETE /api/admin/categories/:id
 *
 * SAFEGUARD: the vehicles.category_id foreign key is ON DELETE SET NULL, so
 * deleting a category in use would silently orphan those vehicles rather than
 * raising an error. This check blocks that and explains what to do instead.
 */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid category id.');

  const category = await categoryModel.findById(id);
  if (!category) throw new ApiError(404, 'Category not found.');

  const inUse = await categoryModel.countVehicles(id);
  if (inUse > 0) {
    throw new ApiError(
      400,
      `“${category.name}” is used by ${inUse} vehicle${inUse === 1 ? '' : 's'}. ` +
      'Move those vehicles to another category first, or deactivate this one instead.'
    );
  }

  await categoryModel.remove(id);
  res.json({ status: 'success', message: 'Category deleted.' });
});

module.exports = { list, detail, create, update, toggleStatus, remove };
