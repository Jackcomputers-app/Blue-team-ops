const router = require('express').Router();
const ctrl = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

router.post('/register', asyncHandler(ctrl.register));
router.post('/login', asyncHandler(ctrl.login));
router.get('/me', authenticate, asyncHandler(ctrl.me));
router.post('/logout', authenticate, asyncHandler(ctrl.logout));

module.exports = router;
