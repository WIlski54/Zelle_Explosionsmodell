import { defineConfig } from 'vite';

export default defineConfig({
  // Relative Pfade: läuft auch unter einem Unterpfad (GitHub Pages, Einbettung in ein Arbeitsblatt).
  base: './',
  server: { host: '127.0.0.1', port: 5174, strictPort: true },
  build: {
    rollupOptions: {
      output: { manualChunks: { three: ['three', 'three/addons/controls/OrbitControls.js', 'three/addons/loaders/GLTFLoader.js', 'three/addons/libs/meshopt_decoder.module.js', 'three/addons/postprocessing/EffectComposer.js', 'three/addons/postprocessing/RenderPass.js', 'three/addons/postprocessing/UnrealBloomPass.js', 'three/addons/postprocessing/OutputPass.js', 'three/addons/math/MeshSurfaceSampler.js', 'three/addons/utils/BufferGeometryUtils.js'] } },
    },
  },
});
