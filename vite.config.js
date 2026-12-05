import { defineConfig } from 'vite';

export default defineConfig({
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
