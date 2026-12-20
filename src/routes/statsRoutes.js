const router = require('express').Router();
const ctrl = require('../controllers/statsController');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

router.get('/', authenticate, asyncHandler(ctrl.summary));

module.exports = router;
