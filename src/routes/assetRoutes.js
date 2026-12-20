const router = require('express').Router();
const ctrl = require('../controllers/assetController');
const { authenticate, authorize } = require('../middleware/auth');
const { asyncHandler } = require('../utils/helpers');

router.use(authenticate);

router.get('/', asyncHandler(ctrl.list));
router.get('/:id', asyncHandler(ctrl.getOne));
router.get('/:id/vulnerabilities', asyncHandler(ctrl.openVulnerabilities));
router.get('/:id/incidents', asyncHandler(ctrl.incidents));

// Only captains manage the asset list.
router.post('/', authorize('captain'), asyncHandler(ctrl.create));
router.put('/:id', authorize('captain'), asyncHandler(ctrl.update));
router.delete('/:id', authorize('captain'), asyncHandler(ctrl.remove));

module.exports = router;
