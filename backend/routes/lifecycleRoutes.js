const express = require('express');
const lifecycleController = require('../controllers/lifecycleController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Templates
router.get('/templates', lifecycleController.listTemplates);
router.post('/templates', requirePermission('lifecycle.templates.manage'), lifecycleController.createTemplate);
router.patch('/templates/:id', requirePermission('lifecycle.templates.manage'), lifecycleController.updateTemplate);
router.delete('/templates/:id', requirePermission('lifecycle.templates.manage'), lifecycleController.deleteTemplate);

// Self-service
router.get('/my', requirePermission('lifecycle.self'), lifecycleController.getMyCases);

// Cases management
router.get('/cases', requirePermission('lifecycle.manage'), lifecycleController.listCases);
router.get('/cases/:id', requirePermission('lifecycle.manage', 'lifecycle.self'), lifecycleController.getCaseById);
router.post('/cases/onboarding', requirePermission('lifecycle.manage'), lifecycleController.startOnboarding);
router.post('/cases/offboarding', requirePermission('lifecycle.manage'), lifecycleController.startOffboarding);
router.post('/cases/:id/tasks', requirePermission('lifecycle.manage'), lifecycleController.addTask);
router.patch('/cases/:id/tasks/:taskId', requirePermission('lifecycle.manage', 'lifecycle.self'), lifecycleController.toggleTask);
router.get('/cases/:id/settlement-preview', requirePermission('lifecycle.manage'), lifecycleController.getSettlementPreview);
router.post('/cases/:id/complete', requirePermission('lifecycle.manage'), lifecycleController.completeCase);
router.post('/cases/:id/cancel', requirePermission('lifecycle.manage'), lifecycleController.cancelCase);

module.exports = router;
