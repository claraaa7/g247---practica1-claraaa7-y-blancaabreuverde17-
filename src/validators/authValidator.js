'use strict';
const { z } = require('zod');

const email = z
  .string({ error: 'El correo es obligatorio.' })
  .trim()
  .toLowerCase()
  .max(254, 'El correo es demasiado largo.')
  .pipe(z.email('Introduce un correo válido.'));

// Registro: no hay campo role, así que (al descartarse lo desconocido) nadie puede registrarse como admin.
const registerSchema = z.object({
  email,
  password: z
    .string({ error: 'La contraseña es obligatoria.' })
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(72, 'La contraseña admite como máximo 72 caracteres (límite de bcrypt).'),
});

const loginSchema = z.object({
  email,
  password: z.string({ error: 'La contraseña es obligatoria.' }).min(1, 'La contraseña es obligatoria.'),
});

module.exports = { registerSchema, loginSchema };