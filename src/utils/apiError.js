'use strict';

/**
 * Typed HTTP error.
 * Controllers/middleware throw ApiError to produce clean JSON errors;
 * the centralized error handler converts it to the response envelope.
 */
class ApiError extends Error {
  /**
   * @param {number} status - HTTP status code
   * @param {string} message - client-safe message
   * @param {Object<string,string>} [errors] - optional field-level validation errors
   */
  constructor(status, message, errors) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

module.exports = ApiError;
