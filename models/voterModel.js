const pool = require('../config/db');

const publicFields = 'id, full_name, voter_id_number, email, is_verified, has_voted, created_at';

const findAll = async () => {
  const [rows] = await pool.query(
    `SELECT ${publicFields}
     FROM voters
     ORDER BY created_at DESC`
  );

  return rows;
};

const findById = async (id) => {
  const [rows] = await pool.query(
    `SELECT ${publicFields}
     FROM voters
     WHERE id = ?`,
    [id]
  );

  return rows[0] || null;
};

const findByEmail = async (email) => {
  const [rows] = await pool.query('SELECT * FROM voters WHERE email = ?', [email]);

  return rows[0] || null;
};

const findByEmailOrVoterId = async (email, voterIdNumber) => {
  const [rows] = await pool.query(
    'SELECT id FROM voters WHERE email = ? OR voter_id_number = ?',
    [email, voterIdNumber]
  );

  return rows[0] || null;
};

const create = async ({ full_name, voter_id_number, email, password_hash }) => {
  const [result] = await pool.query(
    `INSERT INTO voters (full_name, voter_id_number, email, password_hash)
     VALUES (?, ?, ?, ?)`,
    [full_name, voter_id_number, email, password_hash]
  );

  return {
    id: result.insertId,
    full_name,
    voter_id_number,
    email,
    is_verified: false,
    has_voted: false,
  };
};

const updateVerification = async (id, isVerified) => {
  const [result] = await pool.query(
    'UPDATE voters SET is_verified = ? WHERE id = ?',
    [Boolean(isVerified), id]
  );

  return result.affectedRows;
};

const markAsVoted = async (id, connection = pool) => {
  const [result] = await connection.query(
    'UPDATE voters SET has_voted = TRUE WHERE id = ?',
    [id]
  );

  return result.affectedRows;
};

const findByIdForUpdate = async (id, connection) => {
  const [rows] = await connection.query(
    'SELECT id, is_verified, has_voted FROM voters WHERE id = ? FOR UPDATE',
    [id]
  );

  return rows[0] || null;
};

const remove = async (id) => {
  const [result] = await pool.query('DELETE FROM voters WHERE id = ?', [id]);

  return result.affectedRows;
};

module.exports = {
  findAll,
  findById,
  findByEmail,
  findByEmailOrVoterId,
  create,
  updateVerification,
  markAsVoted,
  findByIdForUpdate,
  remove,
};
