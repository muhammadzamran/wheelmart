'use strict';

/**
 * Vehicle routes — URL mapping only; logic lives in controllers.
 * NOTE: "/featured" is declared before "/:id" so it is never swallowed
 * by the id param.
 */

const { Router } = require('express');
const vehiclesController = require('../controllers/vehicles.controller');

const router = Router();

router.get('/', vehiclesController.list);
router.get('/featured', vehiclesController.featured);
router.get('/:id', vehiclesController.detail);

module.exports = router;
