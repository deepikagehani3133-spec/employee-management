const express = require('express');
const roleController = require('../controllers/roleController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// DB-backed permission catalog CRUD
router.get('/permissions', requirePermission('roles.manage', 'users.manage'), roleController.getCatalog);
router.post('/permissions', requirePermission('roles.manage'), roleController.createPermission);
router.patch('/permissions/:id', requirePermission('roles.manage'), roleController.updatePermission);
router.delete('/permissions/:id', requirePermission('roles.manage'), roleController.deletePermission);

// Role CRUD
router.get('/', requirePermission('roles.manage', 'users.manage'), roleController.listRoles);
router.post('/', requirePermission('roles.manage'), roleController.createRole);
router.patch('/:id', requirePermission('roles.manage'), roleController.updateRole);
router.delete('/:id', requirePermission('roles.manage'), roleController.deleteRole);

module.exports = router;
