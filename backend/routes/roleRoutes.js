const express = require('express');
const roleController = require('../controllers/roleController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/permissions', requirePermission('roles.manage', 'users.manage'), roleController.getCatalog);
router.get('/', requirePermission('roles.manage', 'users.manage'), roleController.listRoles);
router.post('/', requirePermission('roles.manage'), roleController.createRole);
router.patch('/:id', requirePermission('roles.manage'), roleController.updateRole);
router.delete('/:id', requirePermission('roles.manage'), roleController.deleteRole);

module.exports = router;
