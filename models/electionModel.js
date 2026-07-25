const pool = require('../config/db');

const allowedStatuses = ['upcoming', 'active', 'closed'];

const findAll = async () => {
  const [rows] = await pool.query(
    `SELECT id, title, start_time, end_time, status
     FROM elections
     ORDER BY start_time DESC`
  );

  return rows;
};

const findById = async (id) => {
  const [rows] = await pool.query(
    `SELECT id, title, start_time, end_time, status
     FROM elections
     WHERE id = ?`,
    [id]
  );

  return rows[0] || null;
};

const create = async ({ title, start_time, end_time, status = 'upcoming' }) => {
  const [result] = await pool.query(
    `INSERT INTO elections (title, start_time, end_time, status)
     VALUES (?, ?, ?, ?)`,
    [title, start_time, end_time, status]
  );

  return {
    id: result.insertId,
    title,
    start_time,
    end_time,
    status,
  };
};

const update = async (id, { title, start_time, end_time, status }) => {
  const [result] = await pool.query(
    `UPDATE elections
     SET title = ?, start_time = ?, end_time = ?, status = ?
     WHERE id = ?`,
    [title, start_time, end_time, status, id]
  );

  return result.affectedRows;
};

const remove = async (id) => {
  const [result] = await pool.query('DELETE FROM elections WHERE id = ?', [id]);

  return result.affectedRows;
};

const isValidStatus = (status) => allowedStatuses.includes(status);

module.exports = {
  allowedStatuses,
  findAll,
  findById,
  create,
  update,
  remove,
  isValidStatus,
};
