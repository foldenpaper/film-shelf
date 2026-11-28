import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: 'web',
  // .env 放在项目根目录
  envDir: fileURLToPath(new URL('.', import.meta.url)),
  // 相对路径：放到 GitHub Pages 的子路径下也能用
  base: './',
  plugins: [react()],
  build: { outDir: '../dist', emptyOutDir: true },
  server: { port: 5173, host: true },
  preview: { port: 5173, host: true },
});
