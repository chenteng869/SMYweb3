import path from 'path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  base: '/',
  build: {
    outDir: 'dist',
    sourcemap: false,
    // Mobile-first: smaller chunks, faster loading
    chunkSizeWarningLimit: 200,
    rollupOptions: {
      output: {
        manualChunks: {
          // React核心单独分包
          'react-vendor': [
            'react',
            'react-dom',
            'react-router-dom',
          ],
          // 通用库
          'ui-vendor': [
            'axios',
            'i18next',
            'react-i18next',
          ],
        },
      },
    },
    // Mobile optimization
    cssCodeSplit: true,
    target: 'es2020', // Modern browsers only (mobile)
  },
  server: {
    host: '0.0.0.0',
    port: 5275,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});