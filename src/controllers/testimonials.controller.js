'use strict';

/**
 * Testimonial endpoints.
 *
 * Public: GET /api/testimonials              — published only
 * Admin:  GET/POST/PUT/DELETE /api/admin/testimonials  (+ reorder)
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const testimonialModel = require('../models/testimonial.model');

/** Normalizes validated body fields into DB-ready values. */
function normalize(body) {
  const rating = Math.min(5, Math.max(1, Math.round(Number(body.rating)) || 5));

  return {
    author_name: String(body.author_name).trim(),
    author_role: String(body.author_role || '').trim() || 'Verified Buyer',
    quote: String(body.quote).trim(),
    rating,
    is_published: ['1', 'true', 'on', true].includes(body.is_published) ? 1 : 0
  };
}

/** GET /api/testimonials (public) */
const listPublic = asyncHandler(async (req, res) => {
  const testimonials = await testimonialModel.findPublished();
  res.json({ status: 'success', data: testimonials });
});

/** GET /api/admin/testimonials */
const list = asyncHandler(async (req, res) => {
  const testimonials = await testimonialModel.findAll();
  res.json({ status: 'success', data: testimonials });
});

/** GET /api/admin/testimonials/:id */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid testimonial id.');

  const testimonial = await testimonialModel.findById(id);
  if (!testimonial) throw new ApiError(404, 'Testimonial not found.');

  res.json({ status: 'success', data: testimonial });
});

/** POST /api/admin/testimonials */
const create = asyncHandler(async (req, res) => {
  const id = await testimonialModel.create(normalize(req.body));
  res.status(201).json({ status: 'success', data: { id }, message: 'Testimonial added.' });
});

/** PUT /api/admin/testimonials/:id */
const update = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid testimonial id.');

  const updated = await testimonialModel.update(id, normalize(req.body));
  if (!updated) throw new ApiError(404, 'Testimonial not found.');

  res.json({ status: 'success', message: 'Testimonial updated.' });
});

/** DELETE /api/admin/testimonials/:id */
const remove = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) throw new ApiError(400, 'Invalid testimonial id.');

  const removed = await testimonialModel.remove(id);
  if (!removed) throw new ApiError(404, 'Testimonial not found.');

  res.json({ status: 'success', message: 'Testimonial deleted.' });
});

/** PATCH /api/admin/testimonials/order  { order: [ids] } */
const reorder = asyncHandler(async (req, res) => {
  const rawOrder = Array.isArray(req.body.order) ? req.body.order : [];
  const orderedIds = rawOrder
    .map((value) => parseInt(value, 10))
    .filter((value) => Number.isFinite(value));

  await testimonialModel.reorder(orderedIds);
  res.json({ status: 'success', message: 'Order updated.' });
});

module.exports = { listPublic, list, detail, create, update, remove, reorder };
