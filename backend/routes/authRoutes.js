const express = require('express');
const controller = require('../controllers/authController');
const validate = require('../middleware/validate');
const { requireAuth, loginLimiter } = require('../middleware/auth');
const { registerSchema, loginSchema } = require('../validators/authValidator');

const router = express.Router();

router.post('/register', validate(registerSchema), controller.register);
router.post('/login', loginLimiter, validate(loginSchema), controller.login);
router.get('/me', requireAuth, controller.me);

module.exports = router;