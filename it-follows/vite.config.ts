/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // MapLibre ships its own worker bundle; pre-bundling it breaks the worker URL in dev.
  optimizeDeps: { exclude: ['maplibre-gl'] },
  build: { chunkSizeWarningLimit: 1400 },
  // design/ holds mockup scripts with their own node:test files.
  test: { include: ['src/**/*.test.{ts,tsx}'] },
})
