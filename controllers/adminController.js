const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const generateToken = require('../utils/generateToken');

const isMissing = (...values) => values.some((value) => value === undefined || value === null || String(value).trim() === '');

const ensureAdmin = (req, res) => {
  if (!req.user || req.user.role !== 'admin') {
    res.status(403).json({ message: 'Admin access required' });
    return false;
  }

  return true;
};

// @desc    Login admin
// @route   POST /api/admin/login
// @access  Public
exports.loginAdmin = async (req, res) => {
  const { username, password } = req.body;

  if (isMissing(username, password)) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  try {
    const [rows] = await pool.query('SELECT * FROM admins WHERE username = ?', [String(username).trim()]);

    if (rows.length === 0) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const admin = rows[0];
    const isPasswordCorrect = await bcrypt.compare(password, admin.password_hash);

    if (!isPasswordCorrect) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = generateToken({ id: admin.id, role: 'admin' });

    return res.json({
      message: 'Admin login successful',
      token,
      admin: {
        id: admin.id,
        username: admin.username,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// @desc    Create admin
// @route   POST /api/admin
// @access  Private - admin
exports.createAdmin = async (req, res) => {
  const { username, password } = req.body;

  if (isMissing(username, password)) {
    return res.status(400).json({ message: 'Username and password are required' });
  }

  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long' });
  }

  try {
    const cleanUsername = String(username).trim();

    const [[adminCount]] = await pool.query('SELECT COUNT(*) AS total FROM admins');

    if (adminCount.total > 0 && !ensureAdmin(req, res)) return;

    const [existing] = await pool.query('SELECT id FROM admins WHERE username = ?', [cleanUsername]);

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Admin username already exists' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO admins (username, password_hash) VALUES (?, ?)',
      [cleanUsername, passwordHash]
    );

    return res.status(201).json({
      message: 'Admin created successfully',
      admin: {
        id: result.insertId,
        username: cleanUsername,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Error creating admin', error: err.message });
  }
};

// @desc    Get dashboard statistics
// @route   GET /api/admin/dashboard
// @access  Private - admin
exports.getDashboardStats = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  try {
    const [[voters]] = await pool.query('SELECT COUNT(*) AS total FROM voters');
    const [[verifiedVoters]] = await pool.query('SELECT COUNT(*) AS total FROM voters WHERE is_verified = TRUE');
    const [[elections]] = await pool.query('SELECT COUNT(*) AS total FROM elections');
    const [[candidates]] = await pool.query('SELECT COUNT(*) AS total FROM candidates');
    const [[votes]] = await pool.query('SELECT COUNT(*) AS total FROM votes');

    return res.json({
      voters: voters.total,
      verified_voters: verifiedVoters.total,
      elections: elections.total,
      candidates: candidates.total,
      votes: votes.total,
    });
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching dashboard stats', error: err.message });
  }
};

// @desc    Get all voters
// @route   GET /api/admin/voters
// @access  Private - admin
exports.getVoters = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  try {
    const [rows] = await pool.query(
      `SELECT id, full_name, voter_id_number, email, is_verified, has_voted, created_at
       FROM voters
       ORDER BY created_at DESC`
    );

    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching voters', error: err.message });
  }
};

// @desc    Verify or unverify a voter
// @route   PATCH /api/admin/voters/:id/verify
// @access  Private - admin
exports.updateVoterVerification = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  const isVerified = req.body.is_verified === undefined ? true : req.body.is_verified === true || req.body.is_verified === 'true';

  try {
    const [result] = await pool.query(
      'UPDATE voters SET is_verified = ? WHERE id = ?',
      [Boolean(isVerified), req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Voter not found' });
    }

    return res.json({ message: Boolean(isVerified) ? 'Voter verified successfully' : 'Voter unverified successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Error updating voter verification', error: err.message });
  }
};

// @desc    Delete voter
// @route   DELETE /api/admin/voters/:id
// @access  Private - admin
exports.deleteVoter = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  try {
    const [result] = await pool.query('DELETE FROM voters WHERE id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Voter not found' });
    }

    return res.json({ message: 'Voter deleted successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Error deleting voter', error: err.message });
  }
};

// @desc    Get elections
// @route   GET /api/admin/elections
// @access  Private - admin
exports.getElections = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  try {
    const [rows] = await pool.query(
      `SELECT id, title, start_time, end_time, status
       FROM elections
       ORDER BY start_time DESC`
    );

    return res.json(rows);
  } catch (err) {
    return res.status(500).json({ message: 'Error fetching elections', error: err.message });
  }
};

// @desc    Create election
// @route   POST /api/admin/elections
// @access  Private - admin
exports.createElection = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  const { title, start_time, end_time, status = 'upcoming' } = req.body;
  const allowedStatuses = ['upcoming', 'active', 'closed'];

  if (isMissing(title, start_time, end_time)) {
    return res.status(400).json({ message: 'Title, start time, and end time are required' });
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid election status' });
  }

  if (new Date(start_time) >= new Date(end_time)) {
    return res.status(400).json({ message: 'End time must be after start time' });
  }

  try {
    const [result] = await pool.query(
      `INSERT INTO elections (title, start_time, end_time, status)
       VALUES (?, ?, ?, ?)`,
      [String(title).trim(), start_time, end_time, status]
    );

    return res.status(201).json({
      message: 'Election created successfully',
      election: {
        id: result.insertId,
        title: String(title).trim(),
        start_time,
        end_time,
        status,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Error creating election', error: err.message });
  }
};

// @desc    Update election
// @route   PUT /api/admin/elections/:id
// @access  Private - admin
exports.updateElection = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  const { title, start_time, end_time, status } = req.body;
  const allowedStatuses = ['upcoming', 'active', 'closed'];

  if (isMissing(title, start_time, end_time, status)) {
    return res.status(400).json({ message: 'Title, start time, end time, and status are required' });
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ message: 'Invalid election status' });
  }

  if (new Date(start_time) >= new Date(end_time)) {
    return res.status(400).json({ message: 'End time must be after start time' });
  }

  try {
    const [result] = await pool.query(
      `UPDATE elections
       SET title = ?, start_time = ?, end_time = ?, status = ?
       WHERE id = ?`,
      [String(title).trim(), start_time, end_time, status, req.params.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Election not found' });
    }

    return res.json({ message: 'Election updated successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Error updating election', error: err.message });
  }
};

// @desc    Delete election
// @route   DELETE /api/admin/elections/:id
// @access  Private - admin
exports.deleteElection = async (req, res) => {
  if (!ensureAdmin(req, res)) return;

  try {
    const [result] = await pool.query('DELETE FROM elections WHERE id = ?', [req.params.id]);

    if (result.affectedRows === 0) {
      return res.status(404).json({ message: 'Election not found' });
    }

    return res.json({ message: 'Election deleted successfully' });
  } catch (err) {
    return res.status(500).json({ message: 'Error deleting election', error: err.message });
  }
};
