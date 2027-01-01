import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The browser calls /api on this server, which forwards to FastAPI. That way the app
// works on any port, and from a phone on the same network, with no CORS setup.
const proxy = {
  '/api': {
    target: process.env.API_TARGET ?? 'http://127.0.0.1:8000',
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api/, ''),
  },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy },
  preview: { proxy },
});
