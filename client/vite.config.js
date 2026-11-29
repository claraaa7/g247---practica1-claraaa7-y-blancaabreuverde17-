import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// El cliente pide a /api/... y Vite lo reenvía a la API de Express (sin el prefijo /api).
// Así no hay problemas de CORS en desarrollo.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
});
