import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  root: 'web',
  // 相对路径：放到 GitHub Pages 的子路径下也能用
  base: './',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 5173, host: true },
  preview: { port: 5173, host: true },
});
