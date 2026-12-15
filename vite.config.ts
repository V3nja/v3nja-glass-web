import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// BILIONMAIL is a static, client-side Vite + React app.
// The temporary-mail provider (Guerrilla Mail) allows browser CORS requests,
// so no server/proxy is required.
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: false,
    // Allow the sandbox preview host (https://<port>-<id>.e2b.app)
    allowedHosts: true,
  },
  preview: {
    host: '0.0.0.0',
    port: 4173,
    allowedHosts: true,
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    cssCodeSplit: true,
  },
});
