const express = require('express');
const userController = require('../controllers/userController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/', requirePermission('users.manage'), userController.listUsers);
router.patch('/:id/role', requirePermission('users.manage'), userController.assignRole);

module.exports = router;
