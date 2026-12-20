const express = require('express');
const holidayController = require('../controllers/holidayController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Any authenticated user can read holidays
router.get('/', holidayController.list);

// Holiday management
router.post('/', requirePermission('holidays.manage'), holidayController.create);
router.patch('/:id', requirePermission('holidays.manage'), holidayController.update);
router.delete('/:id', requirePermission('holidays.manage'), holidayController.remove);

module.exports = router;
