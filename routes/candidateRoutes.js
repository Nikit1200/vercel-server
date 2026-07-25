const express = require('express');
const router = express.Router();
const {
  getCandidates,
  getCandidateById,
  createCandidate,
  updateCandidate,
  deleteCandidate,
} = require('../controllers/candidateController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

router.get('/', getCandidates);
router.get('/:id', getCandidateById);
router.post('/', protect, admin, createCandidate);
router.put('/:id', protect, admin, updateCandidate);
router.delete('/:id', protect, admin, deleteCandidate);

module.exports = router;
