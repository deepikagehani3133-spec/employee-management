const express = require('express');
const leaveTypeController = require('../controllers/leaveTypeController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Any authenticated user can read leave types (needed for request dropdowns & labels)
router.get('/', leaveTypeController.list);

// Admin / HR management routes
router.post('/', requirePermission('leaves.types.manage'), leaveTypeController.create);
router.patch('/:id', requirePermission('leaves.types.manage'), leaveTypeController.update);
router.delete('/:id', requirePermission('leaves.types.manage'), leaveTypeController.remove);

module.exports = router;
