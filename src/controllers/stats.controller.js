'use strict';

/**
 * Dashboard statistics endpoint (admin).
 */

const asyncHandler = require('../utils/asyncHandler');
const vehicleModel = require('../models/vehicle.model');
const categoryModel = require('../models/category.model');
const messageModel = require('../models/message.model');

/** GET /api/admin/stats */
const stats = asyncHandler(async (req, res) => {
  const [vehicles, featured, categories, messages, unread] = await Promise.all([
    vehicleModel.countAll(),
    vehicleModel.countFeatured(),
    categoryModel.count(),
    messageModel.countAll(),
    messageModel.countUnread()
  ]);

  res.json({
    status: 'success',
    data: { vehicles, featured, categories, messages, unread }
  });
});

module.exports = { stats };
