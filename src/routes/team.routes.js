'use strict';

/** Public team route (active members for the About page). */

const { Router } = require('express');
const teamController = require('../controllers/team.controller');

const router = Router();

router.get('/', teamController.listPublic);

module.exports = router;
