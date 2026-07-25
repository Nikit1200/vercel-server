const express = require('express');
const router = express.Router();
const {
  registerVoter,
  loginVoter,
  getVoterProfile,
} = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/register', registerVoter);
router.post('/login', loginVoter);
router.get('/profile', protect, getVoterProfile);

module.exports = router;
