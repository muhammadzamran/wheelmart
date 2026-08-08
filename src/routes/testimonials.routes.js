'use strict';

/** Public testimonials route (published testimonials for the homepage). */

const { Router } = require('express');
const testimonialsController = require('../controllers/testimonials.controller');

const router = Router();

router.get('/', testimonialsController.listPublic);

module.exports = router;
