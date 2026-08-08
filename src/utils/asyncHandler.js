'use strict';

/**
 * Wraps async route handlers so rejected promises flow into the
 * centralized error middleware instead of crashing the process.
 * @param {Function} fn - async controller function
 * @returns {Function} express handler
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
