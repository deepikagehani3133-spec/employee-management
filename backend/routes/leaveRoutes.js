const express = require('express');
const leaveController = require('../controllers/leaveController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.post('/', requirePermission('leaves.request'), leaveController.requestLeave);
router.get('/my', requirePermission('leaves.request'), leaveController.getMyLeaves);
router.get('/balances', requirePermission('leaves.request'), leaveController.getMyBalances);

// Balance management (must appear before /:id routes)
router.get('/balances/history', requirePermission('leaves.balance.manage'), leaveController.getBalanceHistory);
router.post('/balances/adjust', requirePermission('leaves.balance.manage'), leaveController.adjustBalance);
router.post('/balances/grant-quota', requirePermission('leaves.balance.manage'), leaveController.grantAnnualQuota);
router.get('/balances/:employeeId', requirePermission('leaves.balance.manage'), leaveController.getEmployeeBalances);

router.patch('/:id/cancel', requirePermission('leaves.request', 'leaves.approve'), leaveController.cancelLeave);

// Approver routes
router.get('/', requirePermission('leaves.approve'), leaveController.getAllLeaves);
router.patch('/:id/status', requirePermission('leaves.approve'), leaveController.updateStatus);

module.exports = router;
