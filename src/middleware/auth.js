'use strict';
const jwt = require('jsonwebtoken');

const TOKEN_LIFETIME = '2h';

function getSecret() {
  if (!process.env.JWT_SECRET) throw new Error('Falta JWT_SECRET en el archivo .env');
  return process.env.JWT_SECRET;
}

function signToken(user) {
  return jwt.sign({ role: user.role }, getSecret(), { subject: String(user.id), expiresIn: TOKEN_LIFETIME });
}

// Lee "Authorization: Bearer <token>". Devuelve null si no hay cabecera y lanza si el token no es válido.
function readUser(req) {
  const header = req.headers.authorization;
  if (!header) return null;
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new Error('formato');
  const payload = jwt.verify(token, getSecret()); // lanza si está manipulado o caducado
  return { id: Number(payload.sub), role: payload.role };
}

// Exige sesión: sin token válido responde 401.
function authenticate(req, res, next) {
  try {
    const user = readUser(req);
    if (!user) return res.status(401).json({ error: 'Falta el token de autenticación.' });
    req.user = user;
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token no válido o caducado.' });
  }
}

// Sesión opcional (lecturas): sin cabecera sigue como anónimo; con un token inválido responde 401.
function optionalAuth(req, res, next) {
  try {
    req.user = readUser(req); // null si es anónimo
    return next();
  } catch (err) {
    return res.status(401).json({ error: 'Token no válido o caducado.' });
  }
}

module.exports = { signToken, authenticate, optionalAuth };