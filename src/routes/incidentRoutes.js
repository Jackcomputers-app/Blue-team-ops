const router = require('express').Router();
const ctrl = require('../controllers/incidentController');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

router.use(authenticate);

router.get('/', asyncHandler(ctrl.list));
router.get('/:id', asyncHandler(ctrl.getOne));
router.post('/', asyncHandler(ctrl.create));
router.put('/:id', asyncHandler(ctrl.update)); // ownership checked in the controller
router.delete('/:id', authorize('captain'), asyncHandler(ctrl.remove));

module.exports = router;
