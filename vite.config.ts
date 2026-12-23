import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  // GitHub Pages のサブパスでも動くように相対パスにする
  base: './',
  plugins: [react(), tailwindcss()],
});
