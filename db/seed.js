'use strict';
require('dotenv').config();
const bcrypt = require('bcryptjs');
const { Pool } = require('pg');

const BCRYPT_COST = 10;

// Credenciales de demostración (solo para desarrollo local; irán en el README).
const USERS = [
  { key: 'admin', email: 'admin@recetas.com', password: 'Admin1234', role: 'admin' },
  { key: 'user', email: 'user@recetas.com', password: 'User1234', role: 'user' },
];

// [propietario, título, categoría, minutos, publicada, descripción, ingredientes]
const RECIPES = [
  // Las 8 recetas de la P1
  ['user', 'Croquetas de jamón', 'tapas', 45, true, 'La tapa reina: bechamel cremosa por dentro y rebozado crujiente por fuera.',
    ['50 g de mantequilla', '50 g de harina', '500 ml de leche', '150 g de jamón serrano picado', '1 huevo y pan rallado']],
  ['user', 'Patatas bravas', 'tapas', 30, true, 'Patatas fritas en dados con una salsa brava por encima.',
    ['4 patatas medianas', 'Aceite para freír', '1 lata de tomate triturado', '1 cucharadita de pimentón picante']],
  ['user', 'Potaje de garbanzos y espinacas', 'cuchara', 70, true, 'Un plato de cuchara ligero y completo.',
    ['400 g de garbanzos cocidos', '200 g de espinacas frescas', '1 patata', '1 cebolla', '2 dientes de ajo']],
  ['admin', 'Cocido madrileño', 'cuchara', 170, false, 'El plato de cuchara más completo, en tres tiempos.',
    ['300 g de garbanzos', 'Morcillo, tocino, chorizo y morcilla', '1 repollo', '2 patatas', 'Fideos finos']],
  ['admin', 'Gazpacho andaluz', 'frios', 15, true, 'Una crema fría de verduras muy refrescante.',
    ['1 kg de tomates maduros', '1 pimiento verde', '1 pepino', '1 diente de ajo', '50 ml de aceite de oliva']],
  ['admin', 'Ensaladilla rusa', 'frios', 40, false, 'Un clásico de las tapas frías, con patata, atún y mayonesa.',
    ['3 patatas', '2 zanahorias', '1 lata de atún', '100 g de guisantes', 'Mayonesa']],
  ['admin', 'Flan casero', 'postres', 40, true, 'Un postre clásico, con solo cuatro ingredientes.',
    ['4 huevos', '500 ml de leche', '100 g de azúcar', 'Caramelo líquido']],
  ['user', 'Arroz con leche', 'postres', 45, true, 'Un postre de cuchara muy cremoso, con un toque de canela.',
    ['200 g de arroz redondo', '1 litro de leche', '100 g de azúcar', '1 rama de canela', 'Piel de 1 limón']],

  // Recetas nuevas
  ['user', 'Tortilla de patatas', 'tapas', 40, true, 'Jugosa por dentro, con o sin cebolla.',
    ['5 huevos', '4 patatas', '1 cebolla', 'Aceite de oliva', 'Sal']],
  ['admin', 'Pimientos de Padrón', 'tapas', 15, true, 'Unos pican y otros no.',
    ['250 g de pimientos de Padrón', 'Aceite de oliva', 'Sal gorda']],
  ['admin', 'Gambas al ajillo', 'tapas', 15, true, 'Rápidas y llenas de sabor.',
    ['300 g de gambas peladas', '4 dientes de ajo', '1 guindilla', 'Aceite de oliva', 'Perejil']],
  ['user', 'Pan con tomate', 'tapas', 10, false, 'Sencillo y siempre acierta.',
    ['4 rebanadas de pan', '2 tomates maduros', 'Aceite de oliva', 'Sal']],
  ['user', 'Lentejas estofadas', 'cuchara', 60, true, 'Un plato de cuchara de los de toda la vida.',
    ['300 g de lentejas', '1 chorizo', '1 zanahoria', '1 pimiento', '1 cebolla', 'Pimentón']],
  ['admin', 'Fabada asturiana', 'cuchara', 150, true, 'Contundente y cremosa, para días fríos.',
    ['400 g de fabes', 'Chorizo', 'Morcilla', 'Lacón', 'Azafrán']],
  ['admin', 'Sopa de ajo', 'cuchara', 35, true, 'Una sopa humilde que reconforta.',
    ['4 dientes de ajo', 'Pan duro', '1 litro de caldo', '1 cucharadita de pimentón', '2 huevos']],
  ['user', 'Caldo gallego', 'cuchara', 90, false, 'Caldo con verdura y legumbres.',
    ['Grelos', 'Alubias blancas', 'Patatas', 'Unto', 'Chorizo']],
  ['user', 'Salmorejo cordobés', 'frios', 20, true, 'Más espeso que el gazpacho, con jamón y huevo por encima.',
    ['1 kg de tomates', '200 g de pan', '1 diente de ajo', '100 ml de aceite de oliva', 'Jamón y huevo duro']],
  ['admin', 'Ensalada de pimientos asados', 'frios', 45, true, 'Asados al horno y aliñados con ajo.',
    ['4 pimientos rojos', '2 dientes de ajo', 'Aceite de oliva', 'Vinagre', 'Sal']],
  ['user', 'Ensalada de pulpo', 'frios', 50, true, 'Pulpo cocido con patata y pimentón.',
    ['500 g de pulpo cocido', '2 patatas', 'Pimentón', 'Aceite de oliva', 'Sal gorda']],
  ['admin', 'Tarta de queso', 'postres', 70, true, 'Cremosa y con la parte de arriba tostada.',
    ['600 g de queso crema', '5 huevos', '250 g de nata', '200 g de azúcar', '1 cucharada de harina']],
  ['user', 'Natillas caseras', 'postres', 30, true, 'Con yemas y un toque de limón.',
    ['500 ml de leche', '4 yemas', '80 g de azúcar', '1 cucharada de maicena', 'Canela']],
  ['admin', 'Torrijas', 'postres', 30, false, 'El dulce de Semana Santa.',
    ['1 barra de pan del día anterior', '500 ml de leche', '2 huevos', 'Azúcar y canela', 'Aceite para freír']],
  ['user', 'Crema catalana', 'postres', 45, true, 'Con la costra de azúcar quemado.',
    ['500 ml de leche', '5 yemas', '100 g de azúcar', '1 rama de canela', 'Piel de limón']],
  ['admin', 'Albóndigas en salsa', 'tapas', 50, true, 'Tiernas, en salsa de tomate y cebolla.',
    ['500 g de carne picada', '1 huevo', 'Pan rallado', '1 cebolla', 'Tomate triturado']],
  ['user', 'Pisto manchego', 'cuchara', 45, true, 'Verduras a fuego lento.',
    ['2 calabacines', '2 pimientos', '1 cebolla', '400 g de tomate triturado', 'Aceite de oliva']],
  ['admin', 'Ensalada de garbanzos', 'frios', 15, true, 'Fresca y saciante.',
    ['400 g de garbanzos cocidos', '1 tomate', '1 pepino', '1 cebolla', 'Aceite y vinagre']],
];

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error('Falta DATABASE_URL en el archivo .env');
    process.exit(1);
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    // Se vacían las tablas y los ids vuelven a empezar en 1: el seed se puede repetir.
    await client.query('TRUNCATE recipes, users RESTART IDENTITY CASCADE');

    const ids = {};
    for (const u of USERS) {
      const hash = await bcrypt.hash(u.password, BCRYPT_COST);
      const { rows } = await client.query(
        'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3) RETURNING id',
        [u.email, hash, u.role],
      );
      ids[u.key] = rows[0].id;
    }

    for (const [owner, title, category, minutes, published, description, ingredients] of RECIPES) {
      await client.query(
        `INSERT INTO recipes (title, description, ingredients, prep_minutes, published, category, owner_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [title, description, ingredients, minutes, published, category, ids[owner]],
      );
    }

    await client.query('COMMIT');
    console.log(`Seed completado: ${USERS.length} usuarios y ${RECIPES.length} recetas.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('El seed falló:', err.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

main();