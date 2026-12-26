const express = require('express');
const assetController = require('../controllers/assetController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/my', requirePermission('lifecycle.self'), assetController.getMy);
router.get('/', requirePermission('assets.manage', 'lifecycle.manage'), assetController.list);
router.post('/', requirePermission('assets.manage'), assetController.create);
router.patch('/:id', requirePermission('assets.manage'), assetController.update);
router.post('/:id/assign', requirePermission('assets.manage'), assetController.assign);
router.post('/:id/return', requirePermission('assets.manage'), assetController.returnAsset);
router.delete('/:id', requirePermission('assets.manage'), assetController.remove);

module.exports = router;
