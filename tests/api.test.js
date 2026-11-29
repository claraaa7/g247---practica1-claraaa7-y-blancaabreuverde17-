'use strict';
// Pruebas de la API de la P2 contra PostgreSQL (caja negra por HTTP con Supertest).
// No dependen de los datos concretos del seed: los totales esperados se calculan consultando la base de datos
// y lo que cada prueba crea lo borra al terminar.
// Al empezar se recargan los datos iniciales (npm run seed): eso borra lo que hayáis creado a mano.
const { execSync } = require('child_process');
const path = require('path');
const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'secreto-de-pruebas';
const { createApp } = require('../src/app');
const { db, close } = require('../src/db');

const app = createApp();

// Credenciales del seed (db/seed.js): un administrador y un usuario ordinario
const ADMIN = { email: 'admin@recetas.com', password: 'Admin1234' };
const USER = { email: 'user@recetas.com', password: 'User1234' };

const valid = { title: 'Receta de prueba', prepMinutes: 20, category: 'tapas', published: true };
const auth = (token) => ({ Authorization: `Bearer ${token}` });

let admin; // { token, id }
let user;
let other; // usuario ordinario recién registrado: no es dueño de nada

async function login(credentials) {
  const res = await request(app).post('/auth/login').send(credentials);
  expect(res.status).toBe(200);
  return { token: res.body.token, id: res.body.user.id };
}

// Cuenta filas con SQL directo (así los totales esperados salen de la base de datos, no de números fijos).
async function count(where = 'TRUE', values = []) {
  const { rows } = await db.query(`SELECT COUNT(*)::int AS n FROM recipes WHERE ${where}`, values);
  return rows[0].n;
}

// Crea una receta propia de `who` y devuelve su cuerpo.
async function createRecipe(who, overrides = {}) {
  const res = await request(app).post('/recipes').set(auth(who.token)).send({ ...valid, ...overrides });
  expect(res.status).toBe(201);
  return res.body;
}
const removeRecipe = (id) => request(app).delete(`/recipes/${id}`).set(auth(admin.token));

beforeAll(async () => {
  execSync('node db/seed.js', { cwd: path.join(__dirname, '..'), stdio: 'ignore' });
  admin = await login(ADMIN);
  user = await login(USER);
  const email = `otro${Date.now()}@correo.es`;
  await request(app).post('/auth/register').send({ email, password: 'Clave1234' });
  other = await login({ email, password: 'Clave1234' });
});

afterAll(async () => {
  await close();
});

describe('POST /auth/register', () => {
  const email = `nuevo${Date.now()}@correo.es`;

  test('crea un usuario y devuelve 201 con id y correo, sin contraseña ni hash', async () => {
    const res = await request(app).post('/auth/register').send({ email, password: 'Clave1234' });
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(['email', 'id']);
    expect(res.body.email).toBe(email);
  });

  test('un correo duplicado devuelve 409 (también si cambian mayúsculas)', async () => {
    const res = await request(app).post('/auth/register').send({ email: email.toUpperCase(), password: 'Clave1234' });
    expect(res.status).toBe(409);
  });

  test('no se puede registrar un administrador enviando role', async () => {
    const mail = `listo${Date.now()}@correo.es`;
    await request(app).post('/auth/register').send({ email: mail, password: 'Clave1234', role: 'admin' });
    const res = await request(app).post('/auth/login').send({ email: mail, password: 'Clave1234' });
    expect(res.body.user.role).toBe('user');
  });

  test('la contraseña se guarda como hash de bcrypt con coste 10 o más', async () => {
    const { rows } = await db.query('SELECT password_hash FROM users WHERE email = $1', [email]);
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$(1\d|[2-9]\d)\$/);
    expect(rows[0].password_hash).not.toContain('Clave1234');
  });

  test('datos inválidos devuelven 400 con una incidencia por campo', async () => {
    const res = await request(app).post('/auth/register').send({ email: 'no-es-correo', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['email', 'password']);
  });
});

describe('POST /auth/login y GET /auth/me', () => {
  test('credenciales válidas devuelven 200 con token y usuario', async () => {
    const res = await request(app).post('/auth/login').send(USER);
    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe('string');
    expect(res.body.user).toMatchObject({ email: USER.email, role: 'user' });
  });

  test('contraseña incorrecta y correo desconocido dan el mismo 401', async () => {
    const wrongPass = await request(app).post('/auth/login').send({ email: USER.email, password: 'otra-cosa' });
    const unknown = await request(app).post('/auth/login').send({ email: 'nadie@recetas.com', password: USER.password });
    expect(wrongPass.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(wrongPass.body);
  });

  test('/auth/me devuelve el usuario del token y exige token', async () => {
    const ok = await request(app).get('/auth/me').set(auth(admin.token));
    expect(ok.status).toBe(200);
    expect(ok.body).toMatchObject({ email: ADMIN.email, role: 'admin' });
    expect((await request(app).get('/auth/me')).status).toBe(401);
  });

  test('un token manipulado, caducado o con otro esquema devuelve 401', async () => {
    const forged = jwt.sign({ role: 'admin' }, 'otro-secreto', { subject: String(admin.id) });
    const expired = jwt.sign({ role: 'admin' }, process.env.JWT_SECRET, { subject: String(admin.id), expiresIn: -10 });
    expect((await request(app).get('/auth/me').set(auth(forged))).status).toBe(401);
    expect((await request(app).get('/auth/me').set(auth(expired))).status).toBe(401);
    expect((await request(app).get('/auth/me').set({ Authorization: 'Basic abc' })).status).toBe(401);
  });
});

describe('Escrituras: autenticación y permisos', () => {
  test('sin token, POST/PUT/PATCH/DELETE devuelven 401', async () => {
    expect((await request(app).post('/recipes').send(valid)).status).toBe(401);
    expect((await request(app).put('/recipes/1').send(valid)).status).toBe(401);
    expect((await request(app).patch('/recipes/1').send({ published: false })).status).toBe(401);
    expect((await request(app).delete('/recipes/1')).status).toBe(401);
  });

  test('POST crea con 201, Location y propietario tomado de la sesión (ignora ownerId, id y extras)', async () => {
    const res = await request(app)
      .post('/recipes')
      .set(auth(user.token))
      .send({ ...valid, ownerId: admin.id, id: 999999, extra: 'x' });
    expect(res.status).toBe(201);
    expect(res.headers.location).toBe(`/recipes/${res.body.id}`);
    expect(res.body).toMatchObject({ title: 'Receta de prueba', prepMinutes: 20, description: '', ingredients: [] });
    expect(res.body.ownerId).toBe(user.id);
    expect(res.body.id).not.toBe(999999);
    expect(res.body.extra).toBeUndefined();
    await removeRecipe(res.body.id);
  });

  test('un usuario edita y borra lo suyo', async () => {
    const r = await createRecipe(user);
    expect((await request(app).patch(`/recipes/${r.id}`).set(auth(user.token)).send({ published: false })).status).toBe(200);
    expect((await request(app).delete(`/recipes/${r.id}`).set(auth(user.token))).status).toBe(204);
    expect((await request(app).get(`/recipes/${r.id}`).set(auth(user.token))).status).toBe(404);
  });

  test('un usuario recibe 403 al modificar o borrar una receta ajena', async () => {
    const r = await createRecipe(user);
    expect((await request(app).put(`/recipes/${r.id}`).set(auth(other.token)).send(valid)).status).toBe(403);
    expect((await request(app).patch(`/recipes/${r.id}`).set(auth(other.token)).send({ title: 'x' })).status).toBe(403);
    expect((await request(app).delete(`/recipes/${r.id}`).set(auth(other.token))).status).toBe(403);
    expect((await request(app).get(`/recipes/${r.id}`).set(auth(user.token))).body.title).toBe(valid.title); // intacta
    await removeRecipe(r.id);
  });

  test('el administrador puede editar y borrar cualquier receta', async () => {
    const r = await createRecipe(user);
    const edit = await request(app).patch(`/recipes/${r.id}`).set(auth(admin.token)).send({ title: 'Editada por admin' });
    expect(edit.status).toBe(200);
    expect(edit.body.ownerId).toBe(user.id); // sigue siendo del usuario
    expect((await request(app).delete(`/recipes/${r.id}`).set(auth(admin.token))).status).toBe(204);
  });

  test('id inexistente: 404 (antes que validar el cuerpo); id mal formado: 400', async () => {
    expect((await request(app).put('/recipes/999999').set(auth(user.token)).send({})).status).toBe(404);
    expect((await request(app).delete('/recipes/999999').set(auth(user.token))).status).toBe(404);
    expect((await request(app).get('/recipes/99999999999999')).status).toBe(404);
    expect((await request(app).get('/recipes/abc')).status).toBe(400);
    expect((await request(app).get('/recipes/1.5')).status).toBe(400);
  });
});

describe('Validación (Zod)', () => {
  test('POST con varios errores devuelve 400 con una entrada por campo', async () => {
    const res = await request(app)
      .post('/recipes')
      .set(auth(user.token))
      .send({ title: '  ', prepMinutes: 0, category: 'sopas', published: 'true' });
    expect(res.status).toBe(400);
    expect(res.body.errors.map((e) => e.field).sort()).toEqual(['category', 'prepMinutes', 'published', 'title']);
  });

  test('los campos obligatorios no pueden faltar en POST y PUT, pero sí en PATCH', async () => {
    const r = await createRecipe(user);
    const put = (body) => request(app).put(`/recipes/${r.id}`).set(auth(user.token)).send(body);
    const patch = (body) => request(app).patch(`/recipes/${r.id}`).set(auth(user.token)).send(body);
    expect((await put({ title: 'solo título' })).status).toBe(400);
    expect((await patch({ title: 'solo título' })).status).toBe(200);
    expect((await patch({})).status).toBe(400);
    expect((await patch({ prepMinutes: 601 })).status).toBe(400);
    await removeRecipe(r.id);
  });

  test('descripción e ingredientes: límites y recorte de espacios', async () => {
    const tooMany = Array.from({ length: 31 }, (_, i) => `ing${i}`);
    expect((await request(app).post('/recipes').set(auth(user.token)).send({ ...valid, ingredients: tooMany })).status).toBe(400);
    expect((await request(app).post('/recipes').set(auth(user.token)).send({ ...valid, description: 'x'.repeat(501) })).status).toBe(400);
    const r = await createRecipe(user, { title: '  Con espacios  ', ingredients: ['  sal ', 'aceite'] });
    expect(r.title).toBe('Con espacios');
    expect(r.ingredients).toEqual(['sal', 'aceite']);
    await removeRecipe(r.id);
  });

  test('PUT sustituye la receta (lo opcional vuelve a vacío) y PATCH solo cambia lo enviado', async () => {
    const r = await createRecipe(user, { description: 'con descripción', ingredients: ['a'] });
    const patched = await request(app).patch(`/recipes/${r.id}`).set(auth(user.token)).send({ published: false });
    expect(patched.body).toMatchObject({ published: false, description: 'con descripción', ingredients: ['a'] });
    const put = await request(app).put(`/recipes/${r.id}`).set(auth(user.token)).send(valid);
    expect(put.body).toMatchObject({ description: '', ingredients: [] });
    await removeRecipe(r.id);
  });

  test('JSON mal formado devuelve 400 y las rutas desconocidas 404 en JSON', async () => {
    const bad = await request(app)
      .post('/recipes')
      .set(auth(user.token))
      .set('Content-Type', 'application/json')
      .send('{"title": ');
    expect(bad.status).toBe(400);
    expect(bad.body.errors[0]).toEqual({ field: 'body', message: 'JSON mal formado' });
    const nf = await request(app).get('/nada');
    expect(nf.status).toBe(404);
    expect(nf.body.error).toBeDefined();
  });
});

describe('Lectura: visibilidad por rol', () => {
  const totalFor = async (who) => {
    const res = await request(app).get('/recipes?limit=100').set(who ? auth(who.token) : {});
    expect(res.status).toBe(200);
    return res.body.total;
  };

  test('sin sesión solo se ven las publicadas; el usuario ve además las suyas; el admin todas', async () => {
    expect(await totalFor(null)).toBe(await count('published'));
    expect(await totalFor(other)).toBe(await count('published'));
    expect(await totalFor(user)).toBe(await count('published OR owner_id = $1', [user.id]));
    expect(await totalFor(admin)).toBe(await count());
    const anon = await request(app).get('/recipes?limit=100');
    expect(anon.body.items.every((r) => r.published)).toBe(true);
  });

  test('el detalle de un borrador ajeno devuelve 404 y el del propietario o el admin, 200', async () => {
    const draft = await createRecipe(user, { published: false });
    expect((await request(app).get(`/recipes/${draft.id}`)).status).toBe(404);
    expect((await request(app).get(`/recipes/${draft.id}`).set(auth(other.token))).status).toBe(404);
    expect((await request(app).get(`/recipes/${draft.id}`).set(auth(user.token))).status).toBe(200);
    expect((await request(app).get(`/recipes/${draft.id}`).set(auth(admin.token))).status).toBe(200);
    await removeRecipe(draft.id);
  });

  test('/stats respeta el mismo alcance que el listado', async () => {
    for (const who of [null, other, user, admin]) {
      const stats = await request(app).get('/recipes/stats').set(who ? auth(who.token) : {});
      expect(stats.status).toBe(200);
      expect(stats.body.total).toBe(await totalFor(who));
      expect(Object.values(stats.body.byCategory).reduce((a, b) => a + b, 0)).toBe(stats.body.total);
    }
    const adminStats = (await request(app).get('/recipes/stats').set(auth(admin.token))).body;
    expect(adminStats.published).toBe(await count('published'));
  });

  test('/recipes/mine devuelve solo las del usuario (también borradores) y exige sesión', async () => {
    expect((await request(app).get('/recipes/mine')).status).toBe(401);
    const res = await request(app).get('/recipes/mine?limit=100').set(auth(user.token));
    expect(res.body.total).toBe(await count('owner_id = $1', [user.id]));
    expect(res.body.items.every((r) => r.ownerId === user.id)).toBe(true);
    const none = await request(app).get('/recipes/mine').set(auth(other.token));
    expect(none.body).toMatchObject({ total: 0, items: [] });
  });

  test('un token inválido en una lectura pública devuelve 401', async () => {
    expect((await request(app).get('/recipes').set({ Authorization: 'Bearer basura' })).status).toBe(401);
  });
});

describe('Listado: búsqueda, filtros, orden y paginación', () => {
  test('devuelve { page, limit, total, items } y la cabecera X-Total-Count', async () => {
    const published = await count('published');
    const res = await request(app).get('/recipes?page=2&limit=5');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ page: 2, limit: 5, total: published });
    expect(res.body.items).toHaveLength(Math.min(5, Math.max(0, published - 5)));
    expect(res.headers['x-total-count']).toBe(String(published));
    expect(Object.keys(res.body.items[0]).sort()).toEqual(
      ['category', 'createdAt', 'description', 'id', 'ingredients', 'ownerId', 'prepMinutes', 'published', 'title'],
    );
  });

  test('valores por defecto: page 1 y limit 10', async () => {
    const res = await request(app).get('/recipes');
    expect(res.body).toMatchObject({ page: 1, limit: 10 });
    expect(res.body.items.length).toBe(Math.min(10, res.body.total));
  });

  test('page o limit fuera de rango devuelven 400 con una incidencia', async () => {
    for (const q of ['page=0', 'page=-1', 'page=abc', 'limit=0', 'limit=101', 'limit=1.5']) {
      const res = await request(app).get(`/recipes?${q}`);
      expect(res.status).toBe(400);
      expect(res.body.errors).toHaveLength(1);
    }
    expect((await request(app).get('/recipes?limit=100')).status).toBe(200);
  });

  test('una página más allá del final devuelve la lista vacía y el total real', async () => {
    const res = await request(app).get('/recipes?page=500&limit=10');
    expect(res.body.items).toEqual([]);
    expect(res.body.total).toBe(await count('published'));
  });

  test('el total se calcula sobre el conjunto filtrado, antes de paginar', async () => {
    const expected = await count("published AND category = 'postres'");
    const res = await request(app).get('/recipes?category=postres&limit=2&sort=title&order=asc');
    expect(res.body.total).toBe(expected);
    expect(res.body.items.length).toBe(Math.min(2, expected));
    expect(res.body.items.every((r) => r.category === 'postres')).toBe(true);
  });

  test('búsqueda por título sin distinguir mayúsculas; % y _ no son comodines', async () => {
    const tag = `Zq${Date.now()}`;
    const a = await createRecipe(user, { title: `${tag} Uno` });
    const b = await createRecipe(user, { title: `${tag} Dos`, category: 'postres' });
    expect((await request(app).get(`/recipes?search=${tag.toLowerCase()}`)).body.total).toBe(2);
    expect((await request(app).get(`/recipes?search=${tag}&category=postres`)).body.total).toBe(1);
    expect((await request(app).get('/recipes?search=%25')).body.total).toBe(0);
    expect((await request(app).get("/recipes?search=';DROP TABLE recipes;--")).body.total).toBe(0);
    expect((await request(app).get('/recipes')).body.total).toBe(await count('published')); // la tabla sigue ahí
    await removeRecipe(a.id);
    await removeRecipe(b.id);
  });

  test('orden por minutos descendente; parámetros inválidos se ignoran', async () => {
    const res = await request(app).get('/recipes?sort=prepMinutes&order=desc&limit=20');
    const minutes = res.body.items.map((r) => r.prepMinutes);
    expect(minutes).toEqual([...minutes].sort((a, b) => b - a));
    const ignored = await request(app).get('/recipes?sort=password&order=sideways&category=otra&published=quizas&foo=1');
    expect(ignored.status).toBe(200);
    expect(ignored.body.total).toBe(await count('published'));
  });

  test('filtro por estado para un usuario autenticado', async () => {
    const draft = await createRecipe(user, { published: false });
    const res = await request(app).get('/recipes?published=false&limit=100').set(auth(user.token));
    expect(res.body.total).toBe(await count('NOT published AND owner_id = $1', [user.id]));
    expect(res.body.items.every((r) => !r.published)).toBe(true);
    await removeRecipe(draft.id);
  });
});