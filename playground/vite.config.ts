import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const playgroundRoot = dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [vue()],
  root: playgroundRoot,
  build: {
    outDir: resolve(playgroundRoot, 'dist'),
    emptyOutDir: true,
  },
  resolve: {
    alias: {
      'fortune-wheel-vue': resolve(playgroundRoot, '../src/index.ts'),
    },
  },
  server: {
    port: 5173,
  },
})
