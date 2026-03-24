import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  test: {
    // jsdom stellt browser-APIs bereit (DOMParser, Document, Element, ...)
    environment: 'jsdom',
    // Globale Vitest-APIs (describe, it, expect, vi) ohne explizite Imports
    globals: true,
    // Testdateien-Muster
    include: ['src/**/__tests__/**/*.test.ts'],
    // TypeScript-Konfiguration für Tests (schließt __tests__-Ordner ein)
    typecheck: {
      tsconfig: './tsconfig.test.json',
    },
    // Minimaler Coverage-Report (optional, kann mit --coverage aktiviert werden)
    coverage: {
      provider: 'v8',
      include: ['src/api/**', 'src/parser/**', 'src/stores/**', 'src/models/**'],
      exclude: ['src/**/__tests__/**'],
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
})
