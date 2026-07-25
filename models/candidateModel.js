const pool = require('../config/db');

const findAll = async (electionId) => {
  const params = [];
  let sql = `
    SELECT c.id, c.election_id, e.title AS election_title,
           c.name, c.party, c.symbol_url, c.vote_count
    FROM candidates c
    INNER JOIN elections e ON e.id = c.election_id
  `;

  if (electionId) {
    sql += ' WHERE c.election_id = ?';
    params.push(electionId);
  }

  sql += ' ORDER BY c.election_id ASC, c.name ASC';

  const [rows] = await pool.query(sql, params);
  return rows;
};

const findById = async (id) => {
  const [rows] = await pool.query(
    `SELECT c.id, c.election_id, e.title AS election_title,
            c.name, c.party, c.symbol_url, c.vote_count
     FROM candidates c
     INNER JOIN elections e ON e.id = c.election_id
     WHERE c.id = ?`,
    [id]
  );

  return rows[0] || null;
};

const findByIdAndElectionForUpdate = async (id, electionId, connection) => {
  const [rows] = await connection.query(
    `SELECT c.id, c.election_id, e.status, e.start_time, e.end_time
     FROM candidates c
     INNER JOIN elections e ON e.id = c.election_id
     WHERE c.id = ? AND c.election_id = ?
     FOR UPDATE`,
    [id, electionId]
  );

  return rows[0] || null;
};

const findResultsByElection = async (electionId) => {
  const [rows] = await pool.query(
    `SELECT id, name, party, symbol_url, vote_count
     FROM candidates
     WHERE election_id = ?
     ORDER BY vote_count DESC, name ASC`,
    [electionId]
  );

  return rows;
};

const create = async ({ election_id, name, party = null, symbol_url = null }) => {
  const [result] = await pool.query(
    `INSERT INTO candidates (election_id, name, party, symbol_url)
     VALUES (?, ?, ?, ?)`,
    [election_id, name, party, symbol_url]
  );

  return {
    id: result.insertId,
    election_id: Number(election_id),
    name,
    party,
    symbol_url,
    vote_count: 0,
  };
};

const update = async (id, { election_id = null, name, party = null, symbol_url = null }) => {
  const [result] = await pool.query(
    `UPDATE candidates
     SET election_id = COALESCE(?, election_id),
         name = ?,
         party = ?,
         symbol_url = ?
     WHERE id = ?`,
    [election_id, name, party, symbol_url, id]
  );

  return result.affectedRows;
};

const incrementVoteCount = async (id, connection = pool) => {
  const [result] = await connection.query(
    'UPDATE candidates SET vote_count = vote_count + 1 WHERE id = ?',
    [id]
  );

  return result.affectedRows;
};

const remove = async (id) => {
  const [result] = await pool.query('DELETE FROM candidates WHERE id = ?', [id]);

  return result.affectedRows;
};

module.exports = {
  findAll,
  findById,
  findByIdAndElectionForUpdate,
  findResultsByElection,
  create,
  update,
  incrementVoteCount,
  remove,
};
