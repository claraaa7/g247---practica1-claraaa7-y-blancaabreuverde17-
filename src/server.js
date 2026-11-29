'use strict';
// Arranque: lee el .env, comprueba la configuración y abre el puerto.
require('dotenv').config();
const { createApp } = require('./app');

for (const name of ['DATABASE_URL', 'JWT_SECRET']) {
  if (!process.env[name]) {
    console.error(`Falta ${name} en el archivo .env (copia .env.example como .env).`);
    process.exit(1);
  }
}

const PORT = process.env.PORT || 3000;
createApp().listen(PORT, () => console.log(`API escuchando en http://localhost:${PORT}`));