const express = require('express');
const router = express.Router();
const { castVote, getResults, getAllVotes } = require('../controllers/voteController');
const { protect } = require('../middleware/authMiddleware');
const { admin } = require('../middleware/adminMiddleware');

router.post('/cast', protect, castVote);
router.get('/results/:election_id', getResults);
router.get('/', protect, admin, getAllVotes);

module.exports = router;
