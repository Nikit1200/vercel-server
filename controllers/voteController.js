const pool = require('../config/db');

const isMissing = (...values) => values.some((value) => value === undefined || value === null || String(value).trim() === '');

// @desc    Cast a vote
// @route   POST /api/votes/cast
// @access  Private - voter
exports.castVote = async (req, res) => {
  const voterId = req.user.id;
  const { election_id, candidate_id } = req.body;

  if (req.user.role !== 'voter') {
    return res.status(403).json({ message: 'Only voters can cast votes' });
  }

  if (isMissing(election_id, candidate_id)) {
    return res.status(400).json({ message: 'Election ID and candidate ID are required' });
  }

  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [voterRows] = await connection.query(
      'SELECT id, is_verified, has_voted FROM voters WHERE id = ? FOR UPDATE',
      [voterId]
    );

    if (voterRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Voter not found' });
    }

    if (!voterRows[0].is_verified) {
      await connection.rollback();
      return res.status(403).json({ message: 'Account is not verified yet. An admin must verify your account before you can vote.' });
    }

    if (voterRows[0].has_voted) {
      await connection.rollback();
      return res.status(400).json({ message: 'You have already voted' });
    }

    const [candidateRows] = await connection.query(
      `SELECT c.id, c.election_id, e.status, e.start_time, e.end_time
       FROM candidates c
       INNER JOIN elections e ON e.id = c.election_id
       WHERE c.id = ? AND c.election_id = ?
       FOR UPDATE`,
      [candidate_id, election_id]
    );

    if (candidateRows.length === 0) {
      await connection.rollback();
      return res.status(404).json({ message: 'Candidate not found for this election' });
    }

    const election = candidateRows[0];
    const now = new Date();
    const startTime = new Date(election.start_time);
    const endTime = new Date(election.end_time);

    if (election.status !== 'active' || now < startTime || now > endTime) {
      await connection.rollback();
      return res.status(400).json({ message: 'Election is not active' });
    }

    await connection.query(
      'INSERT INTO votes (election_id, candidate_id, voter_id) VALUES (?, ?, ?)',
      [election_id, candidate_id, voterId]
    );

    await connection.query(
      'UPDATE candidates SET vote_count = vote_count + 1 WHERE id = ?',
      [candidate_id]
    );

    await connection.query(
      'UPDATE voters SET has_voted = TRUE WHERE id = ?',
      [voterId]
    );

    await connection.commit();

    const io = req.app.get('io');
    if (io) {
      io.emit('voteUpdate', { election_id: Number(election_id), candidate_id: Number(candidate_id) });
    }

    return res.json({ message: 'Vote cast successfully' });
  } catch (err) {
    await connection.rollback();

    if (err.code === 'ER_DUP_ENTRY') {
      return res.status(400).json({ message: 'You have already voted in this election' });
    }

    return res.status(500).json({ message: 'Error casting vote', error: err.message });
  } finally {
    connection.release();
  }
};

// @desc    Get results for an election
// @route   GET /api/votes/results/:election_id
// @access  Public
exports.getResults = async (req, res) => {
  const { election_id } = req.params;

  if (isMissing(election_id)) {
    return res.status(400).json({ message: 'Election ID is required' });
  }

  try {
    const [electionRows] = await pool.query(
      'SELECT id FROM elections WHERE id = ?',
      [election_id]
    );

    if (electionRows.length === 0) {
      return res.status(404).json({ message: 'Election not found' });
    }

    const [rows] = await pool.query(
      `SELECT id, name, party, symbol_url, vote_count
       FROM candidates
       WHERE election_id = ?
       ORDER BY vote_count DESC, name ASC`,
      [election_id]
    );

    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching results', error: err.message });
  }
};

// @desc    Get all votes for admin/audit use
// @route   GET /api/votes
// @access  Private - admin
exports.getAllVotes = async (req, res) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Admin access required' });
  }

  try {
    const [rows] = await pool.query(
      `SELECT v.id, v.election_id, e.title AS election_title, v.candidate_id,
              c.name AS candidate_name, v.voter_id, v.voted_at
       FROM votes v
       INNER JOIN elections e ON e.id = v.election_id
       INNER JOIN candidates c ON c.id = v.candidate_id
       ORDER BY v.voted_at DESC`
    );

    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching votes', error: err.message });
  }
};
