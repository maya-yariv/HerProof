import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // בקשות ל-/api עוברות לשרת Express
    proxy: { '/api': 'http://localhost:5000' },
  },
  optimizeDeps: { exclude: ['onnxruntime-web'] },
});
