'use strict';
// Acceso a la base de datos de la aplicación: un único Pool de conexiones, creado al usarlo por primera vez.
// Los modelos NO importan este archivo: reciben el objeto `db` como parámetro (inyección de dependencias).
require('dotenv').config();
const { Pool } = require('pg');

let pool = null;

function getPool() {
  if (!pool) {
    if (!process.env.DATABASE_URL) throw new Error('Falta DATABASE_URL en el archivo .env');
    pool = new Pool({ connectionString: process.env.DATABASE_URL });
  }
  return pool;
}

// Interfaz mínima que esperan los modelos: query(texto, valores) -> { rows }
const db = {
  query: (text, values) => getPool().query(text, values),
};

async function close() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

module.exports = { db, getPool, close };