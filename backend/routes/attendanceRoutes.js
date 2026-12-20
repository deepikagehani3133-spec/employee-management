const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { requireAuth, requirePermission } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

// Employee routes
router.post('/check-in', requirePermission('attendance.self'), attendanceController.checkIn);
router.post('/check-out', requirePermission('attendance.self'), attendanceController.checkOut);
router.get('/my', requirePermission('attendance.self'), attendanceController.getMyAttendance);
router.post('/:id/correction', requirePermission('attendance.self'), attendanceController.requestCorrection);

// Manager / HR / Admin routes
router.post('/', requirePermission('attendance.manage'), attendanceController.upsertManual);
router.get('/', requirePermission('attendance.verify', 'attendance.manage'), attendanceController.listAttendance);
router.patch('/:id/verify', requirePermission('attendance.verify'), attendanceController.verifyAttendance);
router.patch('/:id/correction', requirePermission('attendance.verify'), attendanceController.reviewCorrection);

module.exports = router;
