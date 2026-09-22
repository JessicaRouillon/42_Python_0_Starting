import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],

  // Vitest configuration — runs inside Vite so no separate jest.config needed.
  test: {
    environment: 'jsdom',       // simulates a browser DOM for React component tests
    setupFiles: ['./src/tests/setup.js'],
    globals: true,              // makes describe/it/expect available without importing
  },

  server: {
    port: 5173,
    // In development, proxy API and socket requests to the backend container.
    // This avoids CORS issues and mirrors the production nginx setup.
    proxy: {
      '/api': {
        target: 'http://backend:3000',
        changeOrigin: true,
      },
      '/socket.io': {
        target: 'http://backend:3000',
        ws: true,               // enables WebSocket proxying
      },
    },
  },
});