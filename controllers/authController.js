const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const generateToken = require('../utils/generateToken');

const isMissing = (...values) => values.some((value) => value === undefined || value === null || String(value).trim() === '');

// @desc    Register a new voter
// @route   POST /api/auth/register
// @access  Public
exports.registerVoter = async (req, res) => {
  const { full_name, voter_id_number, email, password } = req.body;

  if (isMissing(full_name, voter_id_number, email, password)) {
    return res.status(400).json({ message: 'All fields are required' });
  }

  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Password must be at least 6 characters long' });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();
    const voterIdNumber = String(voter_id_number).trim();

    const [existing] = await pool.query(
      'SELECT id FROM voters WHERE email = ? OR voter_id_number = ?',
      [normalizedEmail, voterIdNumber]
    );

    if (existing.length > 0) {
      return res.status(409).json({ message: 'Voter already registered' });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const [result] = await pool.query(
      `INSERT INTO voters (full_name, voter_id_number, email, password_hash)
       VALUES (?, ?, ?, ?)`,
      [String(full_name).trim(), voterIdNumber, normalizedEmail, passwordHash]
    );

    return res.status(201).json({
      message: 'Registered successfully. Await verification.',
      voter: {
        id: result.insertId,
        full_name: String(full_name).trim(),
        voter_id_number: voterIdNumber,
        email: normalizedEmail,
        is_verified: false,
        has_voted: false,
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// @desc    Login voter
// @route   POST /api/auth/login
// @access  Public
exports.loginVoter = async (req, res) => {
  const { email, password } = req.body;

  if (isMissing(email, password)) {
    return res.status(400).json({ message: 'Email and password are required' });
  }

  try {
    const normalizedEmail = String(email).trim().toLowerCase();

    const [rows] = await pool.query('SELECT * FROM voters WHERE email = ?', [normalizedEmail]);

    if (rows.length === 0) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const voter = rows[0];
    const isPasswordCorrect = await bcrypt.compare(password, voter.password_hash);

    if (!isPasswordCorrect) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const token = generateToken({ id: voter.id, role: 'voter' });
    const isVerified = Boolean(voter.is_verified);

    return res.json({
      message: isVerified ? 'Login successful' : 'Login successful. Account is pending verification.',
      token,
      voter: {
        id: voter.id,
        name: voter.full_name,
        email: voter.email,
        voter_id_number: voter.voter_id_number,
        is_verified: isVerified,
        has_voted: Boolean(voter.has_voted),
      },
    });
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
};

// @desc    Get logged-in voter profile
// @route   GET /api/auth/profile
// @access  Private
exports.getVoterProfile = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT id, full_name, voter_id_number, email, is_verified, has_voted, created_at
       FROM voters
       WHERE id = ?`,
      [req.user.id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ message: 'Voter not found' });
    }

    return res.json(rows[0]);
  } catch (err) {
    return res.status(500).json({ message: 'Server error', error: err.message });
  }
};
