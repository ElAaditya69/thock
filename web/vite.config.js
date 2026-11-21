import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

// The web app imports the shared engine from ../core, which sits outside web/,
// so the dev server is allowed to serve the whole project folder.
export default defineConfig({
  server: {
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    fs: { allow: [fileURLToPath(new URL('..', import.meta.url))] },
  },
  clearScreen: false,
});

