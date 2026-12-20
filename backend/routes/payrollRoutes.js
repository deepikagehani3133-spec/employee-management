const express = require('express');
const payrollController = require('../controllers/payrollController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Employee route — finalized payslips only
router.get('/my', requirePermission('payroll.self'), payrollController.getMyPayslips);

// Payroll management routes
router.get('/runs', requirePermission('payroll.manage', 'payroll.finalize', 'payroll.export'), payrollController.listRuns);
router.post('/runs/generate', requirePermission('payroll.manage'), payrollController.generateDraft);
router.get('/runs/:id', requirePermission('payroll.manage', 'payroll.finalize', 'payroll.export'), payrollController.getRunDetails);
router.patch('/items/:id', requirePermission('payroll.manage'), payrollController.updateDraftItem);
router.post('/runs/:id/finalize', requirePermission('payroll.finalize'), payrollController.finalizeRun);
router.get('/runs/:id/export', requirePermission('payroll.export'), payrollController.exportCsv);

module.exports = router;
