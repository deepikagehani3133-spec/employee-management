// All employee endpoints require a valid JWT and RBAC permissions.
const express = require('express');
const controller = require('../controllers/employeeController');
const validate = require('../middleware/validate');
const { requireAuth, requirePermission } = require('../middleware/auth');
const {
  createEmployeeSchema,
  updateEmployeeSchema,
} = require('../validators/employeeValidator');

const router = express.Router();

router.use(requireAuth);

router.get('/', requirePermission('employees.read'), controller.list);
router.get('/:id', requirePermission('employees.read'), controller.getOne);
router.post('/', requirePermission('employees.write'), validate(createEmployeeSchema), controller.create);
router.put('/:id', requirePermission('employees.write'), validate(updateEmployeeSchema), controller.update);
router.delete('/:id', requirePermission('employees.delete'), controller.remove);

module.exports = router;
