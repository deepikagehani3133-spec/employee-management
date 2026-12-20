const express = require('express');
const overtimeController = require('../controllers/overtimeController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Employee routes
router.get('/my', requirePermission('overtime.self'), overtimeController.getMyOvertime);

// Approver routes
router.get('/', requirePermission('overtime.approve'), overtimeController.listOvertime);
router.patch('/:id/status', requirePermission('overtime.approve'), overtimeController.updateStatus);

module.exports = router;
