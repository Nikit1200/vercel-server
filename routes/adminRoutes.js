const express = require('express');
const router = express.Router();
const {
  loginAdmin,
  createAdmin,
  getDashboardStats,
  getVoters,
  updateVoterVerification,
  deleteVoter,
  getElections,
  createElection,
  updateElection,
  deleteElection,
} = require('../controllers/adminController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

router.post('/login', loginAdmin);
router.post('/', createAdmin);

router.get('/dashboard', protect, admin, getDashboardStats);

router.get('/voters', protect, admin, getVoters);
router.patch('/voters/:id/verify', protect, admin, updateVoterVerification);
router.delete('/voters/:id', protect, admin, deleteVoter);

router.get('/elections', protect, admin, getElections);
router.post('/elections', protect, admin, createElection);
router.put('/elections/:id', protect, admin, updateElection);
router.delete('/elections/:id', protect, admin, deleteElection);

module.exports = router;
