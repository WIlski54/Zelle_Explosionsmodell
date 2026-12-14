import { defineConfig } from 'vite';

export default defineConfig({
  // Relative Pfade: läuft auch unter einem Unterpfad (GitHub Pages, Einbettung in ein Arbeitsblatt).
  base: './',
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three', 'three/addons/controls/OrbitControls.js'] } },
    },
  },
});
