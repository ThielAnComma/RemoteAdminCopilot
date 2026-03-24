import { defineConfig, devices } from '@playwright/test'

/**
 * Playwright E2E-Konfiguration.
 *
 * Die E2E-Tests laufen gegen einen Vite-Dev-Server im Modus "test".
 * Alle SOAP-Requests werden durch Playwright-Route-Interceptors gemockt –
 * es wird kein echter INFONEA® Cube Server benötigt.
 *
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: './e2e/tests',

  // Jeder Test hat ein eigenes Timeout (30 s)
  timeout: 30_000,

  // Tests laufen parallel (je nach workers)
  fullyParallel: true,

  // Im CI: Fehlschlag bei test.only (verhindert versehentliche Einzel-Runs)
  forbidOnly: !!process.env.CI,

  // Im CI: 2 Wiederholungsversuche bei Flakiness
  retries: process.env.CI ? 2 : 0,

  // Im CI: Kein paralleler Run (weniger CPU-Last auf Build-Agents)
  workers: process.env.CI ? 1 : undefined,

  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report' }],
    ['list'],
  ],

  use: {
    // Basis-URL: Vite Dev-Server
    baseURL: 'http://localhost:5173',

    // Traces bei erstem Fehlversuch aufzeichnen (für Debugging)
    trace: 'on-first-retry',

    // Screenshots nur bei Fehler
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  // Vite Dev-Server vor den Tests starten
  webServer: {
    // Vite im Modus "test" starten – lädt .env.test
    command: 'npm run dev -- --mode test',
    url:     'http://localhost:5173',

    // Im CI immer neu starten; lokal ggf. bestehenden Server wiederverwenden
    reuseExistingServer: !process.env.CI,

    timeout: 60_000,

    // VITE_SOAP_BASE_URL als Prozess-Env überschreiben, damit auch bei
    // vorhandenem .env.local der Mock-Endpunkt verwendet wird.
    // Prozess-Env hat in Vite höhere Priorität als .env-Dateien.
    env: {
      VITE_SOAP_BASE_URL: 'https://mock-soap.test/InfoneaCubeServer/adminservice.asmx',
    },
  },
})
