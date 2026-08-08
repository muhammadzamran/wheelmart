'use strict';

/**
 * Brute-force protection for the login route.
 * 10 attempts per 15 minutes per IP; excess requests get a JSON 429.
 */

const rateLimit = require('express-rate-limit');

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      status: 429,
      message: 'Too many login attempts. Please try again in a few minutes.'
    });
  }
});

/**
 * Spam protection for the public vehicle enquiry form.
 * 5 submissions per 10 minutes per IP — generous for a genuine buyer
 * contacting a few vehicles, restrictive for automated spam.
 */
const enquiryLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    res.status(429).json({
      status: 429,
      message: 'You have sent several enquiries already. Please try again shortly.'
    });
  }
});

module.exports = { loginLimiter, enquiryLimiter };
