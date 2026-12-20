const express = require('express');
const settingsController = require('../controllers/settingsController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Any authenticated user can read system settings (currency, work hours, weekend rules)
router.get('/', settingsController.getSettings);

// Admin settings edit
router.patch('/', requirePermission('settings.manage'), settingsController.updateSettings);

module.exports = router;
