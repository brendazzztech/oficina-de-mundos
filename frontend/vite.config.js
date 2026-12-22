import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Um script clássico também funciona em file:// e no WebView sem rede.
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: '../outputs/oficina-v3/home',
    emptyOutDir: true,
    target: 'es2022',
    lib: {
      entry: 'src/home.jsx',
      name: 'OficinaHome',
      formats: ['iife'],
      fileName: () => 'home.js',
      cssFileName: 'home',
    },
    license: { fileName: 'licencas.md' },
  },
});
