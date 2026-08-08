'use strict';

/**
 * Vehicle endpoints (public): paginated list, featured, details.
 */

const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/apiError');
const vehicleModel = require('../models/vehicle.model');
const { buildReport } = require('../utils/inspection');

/** Parses & clamps pagination values so they can be embedded safely. */
function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  let limit = parseInt(query.limit, 10) || 9;
  limit = Math.min(Math.max(limit, 1), 50);
  return { page, limit };
}

/** GET /api/vehicles?search=&category=&page=&limit= */
const list = asyncHandler(async (req, res) => {
  const { page, limit } = parsePagination(req.query);
  const search = String(req.query.search || '').trim().slice(0, 80);
  const rawCategory = String(req.query.category || '').trim();
  const categoryId = /^\d+$/.test(rawCategory) ? Number(rawCategory) : null;

  const { rows, total } = await vehicleModel.findPaginated({ search, categoryId, page, limit });

  res.json({
    status: 'success',
    data: {
      vehicles: rows,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit))
      }
    }
  });
});

/** GET /api/vehicles/featured */
const featured = asyncHandler(async (req, res) => {
  const vehicles = await vehicleModel.findFeatured(8);
  res.json({ status: 'success', data: vehicles });
});

/** GET /api/vehicles/:id */
const detail = asyncHandler(async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (!Number.isFinite(id)) {
    throw new ApiError(400, 'Invalid vehicle id.');
  }

  // Full record: specifications + image gallery + inspection scores.
  const vehicle = await vehicleModel.findFullById(id);
  if (!vehicle) {
    throw new ApiError(404, 'Vehicle not found.');
  }

  const { inspection, ...rest } = vehicle;

  res.json({
    status: 'success',
    data: {
      ...rest,
      // Overall rating is derived here, never stored, so it always matches
      // the individual category scores.
      inspectionReport: buildReport(inspection)
    }
  });
});

module.exports = { list, featured, detail };
