import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub project pages live below /<repository>/.
  // Use the root path for local development.
  base: process.env.PC_KEY_PAGES === 'true' ? '/PC-KEY/' : '/',
  root: 'web',
  publicDir: 'public',
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: false
      }
    }
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true
  }
});
