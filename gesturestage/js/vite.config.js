import { defineConfig } from 'vite';

export default defineConfig({
  root: '.',
  server: {
    open: true // Automatically opens browser when you start
  },
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        train: 'train.html',
        practice: 'practice.html',
        present: 'present.html',
        viewer: 'viewer.html'
      }
    }
  }
});
