require('dotenv').config();
const { Pool } = require('pg');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

pool
  .query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;')
  .then(() => console.log('Base de datos vaciada'))
  .catch((e) => console.error(e.message))
  .finally(() => pool.end());