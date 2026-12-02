import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Output goes straight into Vercel's Build Output API layout so the app can be
// deployed with `vercel deploy --prebuilt` (the engine lives outside this folder).
export default defineConfig({
  plugins: [preact()],
  build: {
    outDir: '.vercel/output/static',
    emptyOutDir: true,
    target: 'es2020',
  },
});
