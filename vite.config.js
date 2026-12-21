import 'dotenv/config';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createDevApiMiddleware } from './server/devApi.js';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'resume-builder-local-api',
      configureServer(server) {
        server.middlewares.use(createDevApiMiddleware(server));
      },
    },
  ],
});
