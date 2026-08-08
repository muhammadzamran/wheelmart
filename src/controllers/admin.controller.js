'use strict';

/**
 * Admin vehicle CRUD endpoints.
 * Input is validated upstream; this controller normalizes and persists.
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const vehicleModel = require('../models/vehicle.model');
const { normalizeScores, buildReport } = require('../utils/inspection');
const { publicPathFor, deleteStoredFile } = require('../middleware/upload.middleware');

/** Trims a string field, returning null when empty (keeps DB clean). */
function optionalText(value) {
  const text = String(value ?? '').trim();
  return text === '' ? null : text;
}

/** Parses an optional integer field, returning null when blank/invalid. */
function optionalInt(value) {
  const text = String(value ?? '').trim();
  if (text === '') return null;
  const num = Number(text);
  return Number.isFinite(num) ? Math.round(num) : null;
}

function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  let limit = parseInt(query.limit, 10) || 10;
  limit = Math.min(Math.max(limit, 1), 50);
  return { page, limit };
}

/** Normalizes + coerces validated body fields into DB-ready values. */
function normalizeVehicle(body) {
  return {
    category_id: String(body.category_id || '').trim() === ''
      ? null
      : Number(body.category_id),
    title: body.title.trim(),
    brand: body.brand.trim(),
    model: body.model.trim(),
    year: Number(body.year),
    price: Number(body.price),
    fuel: body.fuel.trim(),
    transmission: body.transmission.trim(),
    engine: optionalText(body.engine),
    engine_capacity_cc: optionalInt(body.engine_capacity_cc),
    registration_city: optionalText(body.registration_city),
    city_location: optionalText(body.city_location),
    color: optionalText(body.color),
    body_type: optionalText(body.body_type),
    // Only the two valid enum values are ever persisted.
    assembly_type: ['Local', 'Imported'].includes(String(body.assembly_type || '').trim())
      ? String(body.assembly_type).trim()
      : null,
    country: optionalText(body.country),
    city: optionalText(body.city),
    registration_year: optionalInt(body.registration_year),
    registered_in: optionalText(body.registered_in),
    features: optionalText(body.features),
    mileage: String(body.mileage || '').trim() === '' ? null : Number(body.mileage),
    description: body.description ? body.description.trim() : null,
    about_vehicle: optionalText(body.about_vehicle),
    image: body.image || null, // legacy single-image column (gallery supersedes it)
    is_featured: ['1', 'true', 'on', true].includes(body.is_featured) ? 1 : 0,
    status: body.status === 'sold' ? 'sold' : 'active'
  };
}

/** GET /api/admin/vehicles */
const list = asyncHandler(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  const search = String(req.query.search || '').trim().slice(0, 80);

  const { rows, total } = await vehicleModel.findAllAdmin({ search, page, limit });

  res.json({
    status: 'success',
    data: {
      vehicles: rows,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
    }
  });
});

/** GET /api/admin/vehicles/:id */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid vehicle id.');

  // Full record so the edit form can populate specs, gallery and inspection.
  const vehicle = await vehicleModel.findFullById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found.');

  res.json({
    status: 'success',
    data: { ...vehicle, inspectionReport: buildReport(vehicle.inspection) }
  });
});

/** POST /api/admin/vehicles */
const create = asyncHandler(async (req, res) => {
  const data = normalizeVehicle(req.body);
  data.created_by = req.session.adminId;

  const id = await vehicleModel.create(data);

  // Inspection scores are submitted alongside the vehicle in the same form.
  await vehicleModel.saveInspection(id, normalizeScores(req.body));

  res.status(201).json({ status: 'success', data: { id }, message: 'Vehicle created.' });
});

/** PUT /api/admin/vehicles/:id */
const update = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid vehicle id.');

  const data = normalizeVehicle(req.body);
  const updated = await vehicleModel.update(id, data);
  if (!updated) throw new ApiError(404, 'Vehicle not found.');

  await vehicleModel.saveInspection(id, normalizeScores(req.body));

  res.json({ status: 'success', message: 'Vehicle updated.' });
});

/** DELETE /api/admin/vehicles/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid vehicle id.');

  // Collect image paths BEFORE deleting: the FK cascade removes the rows.
  const imagePaths = await vehicleModel.findImagePaths(id);

  const removed = await vehicleModel.remove(id);
  if (!removed) throw new ApiError(404, 'Vehicle not found.');

  // Remove the physical files so deleted vehicles leave no orphaned uploads.
  imagePaths.forEach(deleteStoredFile);
  if (removed.image) deleteStoredFile(removed.image);

  res.json({ status: 'success', message: 'Vehicle deleted.' });
});

/* ── Vehicle gallery images ─────────────────────────────────── */

/** POST /api/admin/vehicles/:id/images  (multipart: images[]) */
const uploadImages = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid vehicle id.');

  const vehicle = await vehicleModel.findById(id);
  if (!vehicle) throw new ApiError(404, 'Vehicle not found.');

  const files = req.files || [];
  if (!files.length) throw new ApiError(400, 'Please choose at least one image.');

  const paths = files.map((file) => publicPathFor(file.filename));
  const images = await vehicleModel.addImages(id, paths);

  res.status(201).json({
    status: 'success',
    data: images,
    message: `${images.length} image${images.length === 1 ? '' : 's'} uploaded.`
  });
});

/** DELETE /api/admin/vehicles/images/:imageId */
const removeImage = asyncHandler(async (req, res) => {
  const imageId = parseInt(req.params.imageId, 10);
  if (!Number.isFinite(imageId)) throw new ApiError(400, 'Invalid image id.');

  const image = await vehicleModel.removeImage(imageId);
  if (!image) throw new ApiError(404, 'Image not found.');

  deleteStoredFile(image.image_path);

  res.json({ status: 'success', message: 'Image deleted.' });
});

/** PATCH /api/admin/vehicles/:id/images/order  { order: [ids], coverId } */
const reorderImages = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid vehicle id.');

  const rawOrder = Array.isArray(req.body.order) ? req.body.order : [];
  const orderedIds = rawOrder
    .map((value) => parseInt(value, 10))
    .filter((value) => Number.isFinite(value));

  const coverId = parseInt(req.body.coverId, 10);

  await vehicleModel.reorderImages(
    id,
    orderedIds,
    Number.isFinite(coverId) ? coverId : null
  );

  res.json({ status: 'success', message: 'Gallery updated.' });
});

module.exports = {
  list, detail, create, update, remove,
  uploadImages, removeImage, reorderImages
};
