const pool = require('../config/db');

const create = async ({ election_id, candidate_id, voter_id }, connection = pool) => {
  const [result] = await connection.query(
    'INSERT INTO votes (election_id, candidate_id, voter_id) VALUES (?, ?, ?)',
    [election_id, candidate_id, voter_id]
  );

  return {
    id: result.insertId,
    election_id,
    candidate_id,
    voter_id,
  };
};

const findAll = async () => {
  const [rows] = await pool.query(
    `SELECT v.id, v.election_id, e.title AS election_title, v.candidate_id,
            c.name AS candidate_name, v.voter_id, v.voted_at
     FROM votes v
     INNER JOIN elections e ON e.id = v.election_id
     INNER JOIN candidates c ON c.id = v.candidate_id
     ORDER BY v.voted_at DESC`
  );

  return rows;
};

const findByVoterAndElection = async (voterId, electionId) => {
  const [rows] = await pool.query(
    'SELECT id, election_id, candidate_id, voter_id, voted_at FROM votes WHERE voter_id = ? AND election_id = ?',
    [voterId, electionId]
  );

  return rows[0] || null;
};

const countAll = async () => {
  const [[result]] = await pool.query('SELECT COUNT(*) AS total FROM votes');

  return result.total;
};

module.exports = {
  create,
  findAll,
  findByVoterAndElection,
  countAll,
};
