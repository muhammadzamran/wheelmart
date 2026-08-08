'use strict';

/**
 * Contact routes — validation middleware + controller.
 * Rules mirror the client-side schema in public/js/pages/contact.js.
 */

const { Router } = require('express');
const { validate } = require('../middleware/validate.middleware');
const contactController = require('../controllers/contact.controller');

const router = Router();

router.post(
  '/',
  validate({
    name: [
      { rule: 'required' },
      { rule: 'minLength', param: 2 },
      { rule: 'maxLength', param: 80 }
    ],
    email: [{ rule: 'required' }, { rule: 'email' }],
    phone: [{ rule: 'required' }, { rule: 'phone' }],
    subject: [
      { rule: 'required' },
      { rule: 'minLength', param: 3 },
      { rule: 'maxLength', param: 120 }
    ],
    message: [
      { rule: 'required' },
      { rule: 'minLength', param: 10 },
      { rule: 'maxLength', param: 500 }
    ]
  }),
  contactController.create
);

module.exports = router;
