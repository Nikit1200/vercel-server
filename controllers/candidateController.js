const pool = require('../config/db');

const isMissing = (...values) => values.some((value) => value === undefined || value === null || String(value).trim() === '');

const ensureAdmin = (req, res) => {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ message: 'Admin access required' });
    return false;
  }

  return true;
};

// @desc    Get all candidates, optionally filtered by election_id
// @route   GET /api/candidates?election_id=1
// @access  Public
exports.getCandidates = async (req, res) => {
  const { election_id } = req.query;

  try {
    const params = [];
    let sql = `
      SELECT c.id, c.election_id, e.title AS election_title,
             c.name, c.party, c.symbol_url, c.vote_count
      FROM candidates c
      INNER JOIN elections e ON e.id = c.election_id
    `;

    if (election_id) {
      sql += ' WHERE c.election_id = ?';
      params.push(election_id);
    }

    sql += ' ORDER BY c.election_id ASC, c.name ASC';

    const [rows] = await pool.query(sql, params);
    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching candidates', error: err.message });
  }
};

// @desc    Get one candidate
// @route   GET /api/candidates/:id
// @access  Public
exports.getCandidateById = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT c.id, c.election_id, e.title AS election_title,
              c.name, c.party, c.symbol_url, c.vote_count
       FROM candidates c
       INNER JOIN elections e ON e.id = c.election_id
       WHERE c.id = ?`,
      [req.params.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    return res.json(rows[0]);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching candidate', error: err.message });
  }
};

// @desc    Create candidate
// @route   POST /api/candidates
// @access  Private - admin
exports.createCandidate = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  const { election_id, name, party, symbol_url } = req.body;

  if (isMissing(election_id, name)) {
    return res.status(400).json({ message: 'Election ID and candidate name are required' });
  }

  try {
    const [electionRows] = await pool.query('SELECT id FROM elections WHERE id = ?', [election_id]);

    if (electionRows.length === 0) {
      return res.status(404).json({ message: 'Election not found' });
    }

    const [result] = await pool.query(
      `INSERT INTO candidates (election_id, name, party, symbol_url)
       VALUES (?, ?, ?, ?)`,
      [
        election_id,
        String(name).trim(),
        party ? String(party).trim() : null,
        symbol_url ? String(symbol_url).trim() : null,
      ]
    );

    return res.status(201).json({
      message: 'Candidate created successfully',
      candidate: {
        id: result.insertId,
        election_id: Number(election_id),
        name: String(name).trim(),
        party: party ? String(party).trim() : null,
        symbol_url: symbol_url ? String(symbol_url).trim() : null,
        vote_count: 0,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Error creating candidate', error: err.message });
  }
};

// @desc    Update candidate
// @route   PUT /api/candidates/:id
// @access  Private - admin
exports.updateCandidate = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  const { election_id, name, party, symbol_url } = req.body;

  if (isMissing(name)) {
    return res.status(400).json({ message: 'Candidate name is required' });
  }

  try {
    if (election_id) {
      const [electionRows] = await pool.query('SELECT id FROM elections WHERE id = ?', [election_id]);

      if (electionRows.length === 0) {
        return res.status(404).json({ message: 'Election not found' });
      }
    }

    const [result] = await pool.query(
      `UPDATE candidates
       SET election_id = COALESCE(?, election_id),
           name = ?,
           party = ?,
           symbol_url = ?
       WHERE id = ?`,
      [
        election_id || null,
        String(name).trim(),
        party ? String(party).trim() : null,
        symbol_url ? String(symbol_url).trim() : null,
        req.params.id,
      ]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    return res.json({ message: 'Candidate updated successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Error updating candidate', error: err.message });
  }
};

// @desc    Delete candidate
// @route   DELETE /api/candidates/:id
// @access  Private - admin
exports.deleteCandidate = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  try {
    const [result] = await pool.query('DELETE FROM candidates WHERE id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Candidate not found' });
    }

    return res.json({ message: 'Candidate deleted successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Error deleting candidate', error: err.message });
  }
};
