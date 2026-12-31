import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { viteStaticCopy } from 'vite-plugin-static-copy';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    viteStaticCopy({
      targets: [
        {
          src: 'node_modules/onnxruntime-web/dist/*.wasm',
          dest: 'ort',
        },
        {
          src: 'node_modules/onnxruntime-web/dist/*.mjs',
          dest: 'ort',
        },
      ],
    }),
  ],
  // ONNX Runtime boots its WASM worker from its own module URL. Keep React
  // and the browser entry point out of that worker.
  build: {
    rollupOptions: {
      output: { manualChunks: { ort: ['onnxruntime-web'] } },
    },
  },
  optimizeDeps: {
    exclude: ['onnxruntime-web'],
  },
});
