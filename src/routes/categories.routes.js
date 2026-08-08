'use strict';

/**
 * Category routes — URL mapping only; logic lives in controllers.
 */

const { Router } = require('express');
const categoriesController = require('../controllers/categories.controller');

const router = Router();

router.get('/', categoriesController.list);

module.exports = router;
