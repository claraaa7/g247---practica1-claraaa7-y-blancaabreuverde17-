'use strict';
// Modelo de usuarios. Igual que el de recetas, recibe la base de datos como dependencia.

const COLUMNS = 'id, email, password_hash, role, created_at';

function createUserModel(db) {
  // Si el correo ya existe, PostgreSQL lanza un error con code '23505' (violación de UNIQUE):
  // la capa superior lo traduce a 409.
  async function create({ email, passwordHash, role = 'user' }) {
    const { rows } = await db.query(
      `INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING ${COLUMNS}`,
      [email, passwordHash, role],
    );
    return rows[0];
  }

  async function findByEmail(email) {
    const { rows } = await db.query(`SELECT ${COLUMNS} FROM users WHERE email = $1`, [email]);
    return rows[0] || null;
  }

  async function findById(id) {
    const { rows } = await db.query(`SELECT ${COLUMNS} FROM users WHERE id = $1`, [id]);
    return rows[0] || null;
  }

  return { create, findByEmail, findById };
}

module.exports = { createUserModel };