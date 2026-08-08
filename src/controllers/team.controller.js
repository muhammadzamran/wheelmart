'use strict';

/**
 * Team member endpoints.
 *
 * Public: GET /api/team                     — active members only
 * Admin:  GET/POST/PUT/DELETE /api/admin/team  (+ photo upload/remove, reorder)
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const teamModel = require('../models/team.model');
const { teamPublicPathFor, deleteTeamFile } = require('../middleware/upload.middleware');

/** Trims a field, returning null when empty so the DB stays clean. */
function optionalText(value) {
  const text = String(value ?? '').trim();
  return text === '' ? null : text;
}

/**
 * Normalizes a profile URL.
 * A bare domain like "linkedin.com/in/me" is upgraded to https:// so the
 * link works when clicked, rather than resolving relative to the site.
 */
function normalizeUrl(value) {
  const text = String(value ?? '').trim();
  if (text === '') return null;
  if (/^https?:\/\//i.test(text)) return text;
  return `https://${text}`;
}

/** Builds DB-ready values from a validated request body. */
function normalize(body) {
  const sortOrder = parseInt(body.sort_order, 10);

  return {
    name: String(body.name).trim(),
    position: String(body.position).trim(),
    bio: optionalText(body.bio),
    email: optionalText(body.email),
    phone: optionalText(body.phone),
    linkedin_url: normalizeUrl(body.linkedin_url),
    github_url: normalizeUrl(body.github_url),
    sort_order: Number.isFinite(sortOrder) ? Math.max(0, sortOrder) : undefined,
    is_active: ['1', 'true', 'on', true].includes(body.is_active) ? 1 : 0
  };
}

/** GET /api/team (public) */
const listPublic = asyncHandler(async (req, res) => {
  const team = await teamModel.findActive();
  res.json({ status: 'success', data: team });
});

/** GET /api/admin/team */
const list = asyncHandler(async (req, res) => {
  const team = await teamModel.findAll();
  res.json({ status: 'success', data: team });
});

/** GET /api/admin/team/:id */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid team member id.');

  const member = await teamModel.findById(id);
  if (!member) throw new ApiError(404, 'Team member not found.');

  res.json({ status: 'success', data: member });
});

/** POST /api/admin/team */
const create = asyncHandler(async (req, res) => {
  const data = normalize(req.body);
  data.photo = null; // uploaded separately once the member exists

  const id = await teamModel.create(data);
  res.status(201).json({ status: 'success', data: { id }, message: 'Team member added.' });
});

/** PUT /api/admin/team/:id */
const update = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid team member id.');

  const existing = await teamModel.findById(id);
  if (!existing) throw new ApiError(404, 'Team member not found.');

  const data = normalize(req.body);
  // Keep the current position in the order when the field is left blank.
  if (data.sort_order === undefined) data.sort_order = existing.sort_order;

  await teamModel.update(id, data);
  res.json({ status: 'success', message: 'Team member updated.' });
});

/** DELETE /api/admin/team/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid team member id.');

  const member = await teamModel.findById(id);
  if (!member) throw new ApiError(404, 'Team member not found.');

  await teamModel.remove(id);
  // Remove the photo file too, so deleted members leave no orphaned uploads.
  deleteTeamFile(member.photo);

  res.json({ status: 'success', message: 'Team member deleted.' });
});

/**
 * POST /api/admin/team/:id/photo  (multipart: photo)
 * Replacing a photo deletes the previous file so uploads never accumulate.
 */
const uploadPhoto = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid team member id.');

  const member = await teamModel.findById(id);
  if (!member) throw new ApiError(404, 'Team member not found.');
  if (!req.file) throw new ApiError(400, 'Please choose a photo to upload.');

  const newPath = teamPublicPathFor(req.file.filename);
  await teamModel.setPhoto(id, newPath);

  if (member.photo && member.photo !== newPath) deleteTeamFile(member.photo);

  res.status(201).json({
    status: 'success',
    data: { photo: newPath },
    message: 'Photo updated.'
  });
});

/** DELETE /api/admin/team/:id/photo */
const removePhoto = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid team member id.');

  const member = await teamModel.findById(id);
  if (!member) throw new ApiError(404, 'Team member not found.');

  if (member.photo) {
    await teamModel.setPhoto(id, null);
    deleteTeamFile(member.photo);
  }

  res.json({ status: 'success', message: 'Photo removed.' });
});

/** PATCH /api/admin/team/order  { order: [ids] } */
const reorder = asyncHandler(async (req, res) => {
  const rawOrder = Array.isArray(req.body.order) ? req.body.order : [];
  const orderedIds = rawOrder
    .map((value) => parseInt(value, 10))
    .filter((value) => Number.isFinite(value));

  await teamModel.reorder(orderedIds);
  res.json({ status: 'success', message: 'Team order updated.' });
});

module.exports = {
  listPublic, list, detail, create, update, remove,
  uploadPhoto, removePhoto, reorder
};
