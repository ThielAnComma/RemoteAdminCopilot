import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [
    vue(),
    // Vuetify: automatisches Import der Komponenten (tree-shaking)
    vuetify({ autoImport: true }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // Build-Output direkt ins IIS-Verzeichnis (für Dev-Workflow: vite build --watch)
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
