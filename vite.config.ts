import { defineConfig, loadEnv } from 'vite';
import cvfDev from './lib/cvf-dev.mjs';
import react from '@vitejs/plugin-react';

const counterScriptPath =
  '/macros/s/AKfycbz2py2LldK05Lm9jVmnDfQuKUFViwY_pxfiYnCcVyaseKgejBPyqEtf4mBP3xNqo7Rv/exec';

// https://vitejs.dev/config/
export default defineConfig(({mode, command}) => {
  if (command === 'serve') Object.assign(process.env, loadEnv(mode, process.cwd(), 'CVF_'));
  return {
  plugins: [react(), ...(command === 'serve' ? [cvfDev()] : [])],
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
  server: {
    host: '127.0.0.1',
    proxy: {
      '/api/visit-counter': {
        target: 'https://script.google.com',
        changeOrigin: true,
        secure: true,
        followRedirects: true,
        rewrite: (path) => {
          const queryStart = path.indexOf('?');
          const query = queryStart >= 0 ? path.slice(queryStart) : '';
          return `${counterScriptPath}${query}`;
        },
      },
      '/joinway-canti-source': {
        target: 'https://www.joinway.org',
        changeOrigin: true,
        secure: true,
        rewrite: () => '/canti/',
      },
    },
  },
  };
});
