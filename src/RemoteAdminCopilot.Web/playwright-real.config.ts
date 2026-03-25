import { defineConfig, devices } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

/**
 * Playwright-Konfiguration für Tests gegen den echten INFONEA® Cube Server.
 *
 * ── Zwei Betriebsmodi ────────────────────────────────────────────────────────
 *
 * Modus A – Deployte App (empfohlen, kein CORS-/NTLM-Problem):
 *   Env: E2E_BASE_URL=https://nbthielan04.comma-soft.net/InfoneaCubeServer/remoteadmin/
 *   Playwright navigiert direkt zur produktiven IIS-Seite.
 *   Kein lokaler Vite-Server nötig.
 *   Starten: npm run test:e2e:real:headed
 *
 * Modus B – Lokaler Vite Dev-Server (erfordert CORS-fähigen INFONEA-Server):
 *   Env: (kein E2E_BASE_URL gesetzt) → verwendet http://localhost:5174
 *   Playwright startet Vite auf Port 5174 (oder reused einen laufenden Server).
 *   SOAP-Calls gehen an VITE_SOAP_BASE_URL aus .env.local → Cross-Origin.
 *   Funktioniert nur, wenn der CubeServer CORS-Header für localhost sendet.
 *   In Headed-Modus (--headed) kann Windows-NTLM greifen.
 *
 * ── Sicherheitsgarantien ─────────────────────────────────────────────────────
 *   - Nur Datenräume mit Präfix "E2ETest_" werden angelegt/gelöscht
 *   - beforeAll und afterAll bereinigen veraltete Test-Entitäten automatisch
 *   - Alle anderen Produktionsdaten werden niemals angefasst
 */

// ── .env / .env.local lesen ───────────────────────────────────────────────

function parseEnvFile(filename: string): Record<string, string> {
  const result: Record<string, string> = {}
  try {
    const lines = fs.readFileSync(path.join(process.cwd(), filename), 'utf8').split('\n')
    for (const line of lines) {
      const trimmed = line.trim()
      if (!trimmed || trimmed.startsWith('#')) continue
      const eqIdx = trimmed.indexOf('=')
      if (eqIdx < 0) continue
      const key = trimmed.slice(0, eqIdx).trim()
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '')
      if (key) result[key] = val
    }
  } catch { /* Datei existiert nicht */ }
  return result
}

const envBase  = parseEnvFile('.env')
const envLocal = parseEnvFile('.env.local')
const merged   = { ...envBase, ...envLocal }

const SOAP_BASE_URL = merged['VITE_SOAP_BASE_URL'] ?? ''

// E2E_BASE_URL: URL der App, gegen die Playwright testet.
// Wenn auf eine externe URL gesetzt (deployte App), kein lokaler Vite-Server nötig.
// Wenn nicht gesetzt → lokaler Dev-Server auf Port 5174.
const E2E_BASE_URL   = process.env.E2E_BASE_URL ?? 'http://localhost:5174'
const isExternalBase = !E2E_BASE_URL.startsWith('http://localhost')

// Für Zugriff in Testdateien
process.env.E2E_SOAP_BASE_URL = SOAP_BASE_URL
process.env.E2E_BASE_URL      = E2E_BASE_URL

if (!SOAP_BASE_URL || SOAP_BASE_URL.includes('<') || SOAP_BASE_URL.includes('>')) {
  console.warn(
    '\n⚠️  VITE_SOAP_BASE_URL nicht konfiguriert oder enthält Platzhalter.' +
    '\n   Real-Server-Tests werden übersprungen.' +
    '\n   Bitte .env.local anlegen: VITE_SOAP_BASE_URL=https://<host>/InfoneaCubeServer/adminservice.asmx\n',
  )
}

// Hostname für NTLM-Auth-Flags (z.B. "nbthielan04.comma-soft.net")
const ntlmHost = (() => {
  try { return new URL(SOAP_BASE_URL).hostname } catch { return '*' }
})()

console.log(`\n▶  Real-Server-Tests | Modus: ${isExternalBase ? 'Deployte App' : 'Lokaler Vite-Server'}`)
console.log(`   E2E_BASE_URL:  ${E2E_BASE_URL}`)
console.log(`   SOAP_BASE_URL: ${SOAP_BASE_URL || '(nicht konfiguriert)'}`)
console.log(`   NTLM-Host:     ${ntlmHost}`)

export default defineConfig({
  testDir: './e2e/tests-real',

  timeout: 60_000,
  expect:  { timeout: 15_000 },

  fullyParallel: false,
  workers:       1,

  forbidOnly: !!process.env.CI,
  retries:    0,

  reporter: [
    ['html', { open: 'never', outputFolder: 'playwright-report-real' }],
    ['list'],
  ],

  use: {
    baseURL: E2E_BASE_URL,

    // Selbstsignierte Zertifikate im Intranet tolerieren
    ignoreHTTPSErrors: true,

    trace:      'retain-on-failure',
    screenshot: 'only-on-failure',
  },

  projects: [
    {
      name: 'chromium-real',
      use:  {
        ...devices['Desktop Chrome'],
        // NTLM-Unterstützung in headless Chromium aktivieren.
        // Chromium verhandelt ohne diese Flags kein SSPI/NTLM-Auth automatisch.
        launchOptions: {
          args: [
            // Intranet-Hosts für Integrated Windows Auth freigeben
            `--auth-server-allowlist=${ntlmHost}`,
            `--auth-negotiate-delegate-allowlist=${ntlmHost}`,
          ],
        },
      },
    },
  ],

  // Nur im Lokalen Modus (Modus B) einen Dev-Server starten.
  // Im externen Modus (Modus A) navigiert Playwright direkt zur deployte App.
  ...(isExternalBase ? {} : {
    webServer: {
      command:             'npx vite --port 5174',
      url:                 'http://localhost:5174',
      reuseExistingServer: true,
      timeout:             60_000,
    },
  }),
})
