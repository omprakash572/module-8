const express = require('express');
const { register, login, logout, refreshToken, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/logout', logout); // Logout can potentially be public if just clearing cookie, but good torevoke token if valid
router.post('/refresh-token', refreshToken);
router.get('/me', protect, getMe);

module.exports = router;
