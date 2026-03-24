import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vuetify from 'vite-plugin-vuetify'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig(({ mode }) => {
  // Env-Variablen laden (auch ohne import.meta.env, z.B. für base-Option)
  const env = loadEnv(mode, process.cwd())

  return {
    // Basis-Pfad für IIS-Unterverzeichnis, z.B. "/remoteadmin/"
    // Im Dev-Modus (vite dev) wird "/" verwendet
    base: mode === 'production' ? (env.VITE_APP_BASE ?? '/') : '/',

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

    // Build-Output:
    //   - Produktion: direkt in den IIS-Unterordner (kein separates Deploy-Skript nötig)
    //   - Entwicklung (watch-Modus): ebenfalls direkt in IIS → Browser-Refresh genügt
    build: {
      outDir:
        mode === 'production'
          ? 'D:/tfs/_Releases/Cube/R49/HF Dev/runtime/virtual directory/remoteadmin'
          : 'dist',
      emptyOutDir: true,
      // Source Maps für einfacheres Debugging im Intranet
      sourcemap: mode !== 'production',
    },
  }
})
