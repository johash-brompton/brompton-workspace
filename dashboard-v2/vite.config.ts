import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));
const serverPort = Number(process.env.DASH_SERVER_PORT || process.env.PORT || 4321);
const target = `http://127.0.0.1:${serverPort}`;
const tokenPath = path.resolve(here, '..', '.scratch', `dashboard-token-${serverPort}`);

/**
 * The production server writes its per-launch token into index.html as <meta name="brommie-token">.
 * Under Vite the page is not served by that server, so read the same token from the file the
 * server writes (.scratch/dashboard-token-<port>) and inject it on each page load. Restarting the
 * server makes a new token: reload the page.
 */
function brommieToken(): Plugin {
  return {
    name: 'brommie-token',
    transformIndexHtml() {
      let token = '';
      try {
        token = fs.readFileSync(tokenPath, 'utf8').trim();
      } catch {
        token = '';
      }
      return [{ tag: 'meta', attrs: { name: 'brommie-token', content: token }, injectTo: 'head' }];
    },
  };
}

export default defineConfig({
  plugins: [react(), brommieToken()],
  resolve: { alias: { '@': path.resolve(here, 'src') } },
  server: {
    port: Number(process.env.DASH_VITE_PORT || 5173),
    host: '127.0.0.1',
    proxy: {
      '/api': {
        target,
        changeOrigin: true, // sets Host to 127.0.0.1:<server port>, which the server's Host check requires
        configure: (proxy) => {
          // The server also checks Origin on mutating calls; present the browser's origin as the server's own.
          proxy.on('proxyReq', (proxyReq) => {
            if (proxyReq.getHeader('origin')) proxyReq.setHeader('origin', target);
          });
        },
      },
    },
  },
  build: { chunkSizeWarningLimit: 1500 },
});
