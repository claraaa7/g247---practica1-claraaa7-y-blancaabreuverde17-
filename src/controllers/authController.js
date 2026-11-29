'use strict';
const bcrypt = require('bcryptjs');
const asyncHandler = require('../middleware/asyncHandler');
const { signToken } = require('../middleware/auth');

const BCRYPT_COST = 10;
// Hash de relleno: si el correo no existe también se hace una comparación, para que la respuesta
// tarde lo mismo y no se pueda averiguar qué correos están registrados.
const DUMMY_HASH = bcrypt.hashSync('contraseña-de-relleno', BCRYPT_COST);

function createAuthController({ users }) {
  const register = asyncHandler(async (req, res) => {
    const { email, password } = req.validated;
    const passwordHash = await bcrypt.hash(password, BCRYPT_COST);
    try {
      // El rol no viene del cliente: todo registro crea un usuario ordinario.
      const user = await users.create({ email, passwordHash, role: 'user' });
      return res.status(201).json({ id: user.id, email: user.email });
    } catch (err) {
      if (err.code === '23505') return res.status(409).json({ error: 'Ya existe una cuenta con ese correo.' });
      throw err;
    }
  });

  const login = asyncHandler(async (req, res) => {
    const { email, password } = req.validated;
    const user = await users.findByEmail(email);
    const passwordOk = await bcrypt.compare(password, user ? user.password_hash : DUMMY_HASH);
    // Mismo mensaje si falla el correo o la contraseña.
    if (!user || !passwordOk) return res.status(401).json({ error: 'Correo o contraseña incorrectos.' });
    return res.status(200).json({
      token: signToken(user),
      user: { id: user.id, email: user.email, role: user.role },
    });
  });

  // Devuelve quién es el usuario del token: sirve al cliente para recuperar la sesión al recargar.
  const me = asyncHandler(async (req, res) => {
    const user = await users.findById(req.user.id);
    if (!user) return res.status(401).json({ error: 'La cuenta ya no existe.' });
    return res.json({ id: user.id, email: user.email, role: user.role });
  });

  return { register, login, me };
}

module.exports = { createAuthController };