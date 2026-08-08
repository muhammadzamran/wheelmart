'use strict';

/**
 * Auth routes — rate limiting + validation + controller.
 */

const { Router } = require('express');
const { validate } = require('../middleware/validate.middleware');
const { loginLimiter } = require('../middleware/rateLimit.middleware');
const authController = require('../controllers/auth.controller');

const router = Router();

router.post(
  '/login',
  loginLimiter, // brute-force protection (10 attempts / 15 min)
  validate({
    username: [{ rule: 'required', message: 'Please enter your username.' }],
    password: [
      { rule: 'required', message: 'Please enter your password.' },
      { rule: 'minLength', param: 6, message: 'Passwords are at least 6 characters.' }
    ]
  }),
  authController.login
);

router.post('/logout', authController.logout);
router.get('/me', authController.me);

module.exports = router;
