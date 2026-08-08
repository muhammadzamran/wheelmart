'use strict';

/**
 * Categories endpoints (public).
 */

const asyncHandler = require('../utils/asyncHandler');
const categoryModel = require('../models/category.model');

/** GET /api/categories */
const list = asyncHandler(async (req, res) => {
  const categories = await categoryModel.findAll();
  res.json({ status: 'success', data: categories });
});

module.exports = { list };
