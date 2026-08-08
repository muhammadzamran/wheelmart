'use strict';

/**
 * Public vehicle enquiry route ("Send Us Message").
 * Rules mirror the client-side schema in public/js/components/enquiry-modal.js.
 */

const { Router } = require('express');
const { validate } = require('../middleware/validate.middleware');
const enquiriesController = require('../controllers/enquiries.controller');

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
    message: [
      { rule: 'required' },
      { rule: 'minLength', param: 10 },
      { rule: 'maxLength', param: 500 }
    ]
  }),
  enquiriesController.submit
);

module.exports = router;
