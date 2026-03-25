import { expect, test } from '@playwright/test'
import { DataSpacesPage } from '../pages/dataspaces.page'
import { E2E_PREFIX, cleanupE2ETestCubes, testCubeName } from '../support/cleanup-helper'

/**
 * E2E-Tests gegen den echten INFONEA® Cube Server.
 *
 * Starten:
 *   npm run test:e2e:real
 *   npm run test:e2e:real:headed
 *
 * Alle Tests sind serial (workers: 1) – kein paralleler Zugriff auf den Server.
 *
 * ── Sicherheitsregeln ────────────────────────────────────────────────────────
 *
 *   1. Alle Test-Datenräume beginnen mit E2E_PREFIX = 'E2ETest_'
 *   2. Kein Test löscht Cubes, die er nicht selbst erstellt hat
 *   3. Jeder Test bereinigt seine eigenen Daten in einem try/finally-Block
 *   4. beforeAll: löscht veraltete E2ETest_-Cubes aus fehlgeschlagenen Vorläufen
 *   5. afterAll:  Sicherheitsnetz – löscht alle verbliebenen E2ETest_-Cubes
 *   6. cleanupE2ETestCubes() löscht AUSSCHLIESSLICH Cubes mit E2E_PREFIX
 */

// ── Konfigurationscheck ────────────────────────────────────────────────────

/** SOAP-Base-URL, in playwright-real.config.ts aus .env.local gelesen. */
const SOAP_BASE_URL = process.env.E2E_SOAP_BASE_URL ?? ''

/** App-URL, gegen die Playwright testet (ggf. deployte App). */
const E2E_BASE_URL  = process.env.E2E_BASE_URL ?? 'http://localhost:5174'

const isConfigured =
  !!SOAP_BASE_URL &&
  !SOAP_BASE_URL.includes('<') &&
  !SOAP_BASE_URL.includes('>') &&
  SOAP_BASE_URL.startsWith('http')

// ── Run-ID ─────────────────────────────────────────────────────────────────

/**
 * Eindeutige Run-ID für diesen Testlauf.
 * Verhindert Namenskollisionen bei gleichzeitigen Ausführungen oder
 * nach fehlgeschlagener Bereinigung früherer Läufe.
 * Format: 8 alphanumerische Zeichen, Großbuchstaben.
 */
const RUN_ID = Date.now().toString(36).toUpperCase().slice(-8)

/**
 * Verzeichnis für neu angelegte Test-Datenräume.
 * Muss auf dem Cube-Server als Pfad existieren.
 * Überschreibbar per Prozess-Env: E2E_CUBE_DIRECTORY=D:\CubeData
 */
const E2E_CUBE_DIRECTORY = process.env.E2E_CUBE_DIRECTORY ?? 'C:\\Windows\\Temp'

// ── Testsuite ──────────────────────────────────────────────────────────────

test.describe.serial('Datenräume – Live-Server', () => {

  // ── Skip-Mechanismus ──────────────────────────────────────────────────────

  test.beforeEach(({}, testInfo) => {
    if (!isConfigured) {
      testInfo.skip(
        true,
        `Real-Server-Tests übersprungen: VITE_SOAP_BASE_URL ist nicht konfiguriert ` +
        `oder enthält Platzhalter. ` +
        `Bitte .env.local anlegen: VITE_SOAP_BASE_URL=https://<host>/InfoneaCubeServer/adminservice.asmx ` +
        `(aktueller Wert: '${SOAP_BASE_URL || '(leer)'}', E2E_BASE_URL: '${E2E_BASE_URL}')`,
      )
    }
  })

  // ── Bereinigung vor dem ersten Test ───────────────────────────────────────

  test.beforeAll(async ({ browser }) => {
    if (!isConfigured) return

    console.log(`\n[beforeAll] Run-ID: ${RUN_ID}`)
    console.log(`[beforeAll] Suche veraltete ${E2E_PREFIX}*-Cubes aus Vorläufen…`)

    const ctx  = await browser.newContext()
    const page = await ctx.newPage()

    try {
      const cleaned = await cleanupE2ETestCubes(page)
      if (cleaned.length > 0) {
        console.log(`[beforeAll] ${cleaned.length} veraltete Test-Cube(s) bereinigt:`, cleaned)
      } else {
        console.log('[beforeAll] Keine veralteten Test-Cubes gefunden.')
      }
    } catch (e) {
      // Nicht kritisch – Tests laufen trotzdem; afterAll räumt auf
      console.warn('[beforeAll] Cleanup-Fehler (nicht kritisch):', e)
    } finally {
      await ctx.close()
    }
  })

  // ── Sicherheitsnetz nach dem letzten Test ─────────────────────────────────

  test.afterAll(async ({ browser }) => {
    if (!isConfigured) return

    console.log(`\n[afterAll] Finale Bereinigung aller ${E2E_PREFIX}*-Cubes…`)

    const ctx  = await browser.newContext()
    const page = await ctx.newPage()

    try {
      const cleaned = await cleanupE2ETestCubes(page)
      if (cleaned.length > 0) {
        console.log(`[afterAll] ${cleaned.length} Test-Cube(s) bereinigt:`, cleaned)
      } else {
        console.log('[afterAll] Keine Test-Cubes mehr vorhanden – alles sauber.')
      }
    } catch (e) {
      console.warn('[afterAll] Cleanup-Fehler:', e)
    } finally {
      await ctx.close()
    }
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Test 1 – Strukturprüfung (read-only, keine Datenänderung)
  // ─────────────────────────────────────────────────────────────────────────

  test('App lädt korrekt und zeigt die Datenräume-Tabelle', async ({ page }) => {
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable(30_000)

    // Strukturprüfung – keine spezifischen Cube-Namen assertieren,
    // da der echte Server unterschiedliche Daten enthält
    await expect(dsPage.pageHeading).toBeVisible()
    await expect(dsPage.addButton).toBeVisible()
    await expect(dsPage.reloadDetailsBtn).toBeVisible()
    await expect(dsPage.searchInput).toBeVisible()

    // Tabelle vorhanden – Vuetify rendert immer mindestens eine <tr>
    // (Datenzeile ODER die spezielle 'no-data'-Zeile)
    await expect(dsPage.tableBody.locator('tr').first()).toBeVisible()
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Test 2 – Suchfeld (read-only)
  // ─────────────────────────────────────────────────────────────────────────

  test('Suchfeld filtert Datenräume und lässt sich zurücksetzen', async ({ page }) => {
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable(30_000)

    // Suche nach einem garantiert nicht vorhandenen String → leere Tabelle
    const ghostName = `_NichtVorhanden_${RUN_ID}_`
    await dsPage.searchInput.fill(ghostName)
    await expect(dsPage.noDataText).toBeVisible({ timeout: 5_000 })

    // Suche leeren → Tabelle wieder sichtbar
    await dsPage.searchInput.clear()
    await expect(dsPage.tableBody.locator('tr').first()).toBeVisible({ timeout: 10_000 })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Test 3 – Neuen Datenraum anlegen und löschen
  // ─────────────────────────────────────────────────────────────────────────

  test('Datenraum anlegen und löschen', async ({ page }) => {
    const name   = testCubeName(RUN_ID, 'Create')
    const dsPage = new DataSpacesPage(page)

    // ── Netzwerk-Diagnose: SOAP-Request + Response vollständig mitloggen ────────
    // Für EditMultiCubeConfiguration und GetMultiCubeConfiguration wird
    // der KOMPLETTE Body ausgegeben (kein Truncate), damit wir sehen
    // ob der Server Fehler zurückgibt die nicht als HTTP-Fehler/SOAP-Fault
    // codiert sind, und ob der Request korrekt formuliert war.
    page.on('request', (request) => {
      const url = request.url()
      if (!url.toLowerCase().includes('adminservice')) return
      const postData = request.postData() ?? ''
      // Nur Edit-/GetMultiCube-Calls vollständig loggen (nicht GetCubeConfiguration-Spam)
      if (postData.includes('EditMultiCube') || postData.includes('GetMultiCubeConf') ||
          url.includes('GetMultiCubeConf')) {
        console.log(`\n[REQ] ${request.method()} ${url}`)
        console.log(`[REQ] Body: ${postData}`)
      }
    })
    page.on('response', async (response) => {
      const url = response.url()
      if (!url.toLowerCase().includes('adminservice')) return
      try {
        const body = await response.text()
        const status = response.status()
        // Für Edit-/GetMultiCube-Calls VOLLSTÄNDIGEN Body loggen
        if (url.includes('GetMultiCubeConf') || body.includes('EditMultiCube')) {
          console.log(`\n[SOAP-FULL] ${response.request().method()} ${url} → HTTP ${status}`)
          console.log(`[SOAP-FULL] Body: ${body}`)
        }
      } catch { /* Response-Body bereits gelesen – ignorieren */ }
    })

    await dsPage.goto()
    await dsPage.waitForTable(30_000)

    // ── Anlegen ─────────────────────────────────────────────────────────────
    await dsPage.openCreateDialog()
    await expect(dsPage.dialogTitle).toContainText('Neuer Datenraum')

    await dsPage.nameInput.fill(name)
    await dsPage.selectScope('Shared')     // Shared: kein erhöhtes Recht benötigt
    await dsPage.ownerInput.fill('E2E-Testlauf')
    await dsPage.directoryInput.fill(E2E_CUBE_DIRECTORY)
    await dsPage.submitBtn.click()

    // Warten bis Dialog zu geht (Erfolg) ODER Fehler-Banner erscheint (SOAP-Fault)
    await Promise.race([
      dsPage.dialog.waitFor({ state: 'hidden',  timeout: 25_000 }),
      dsPage.errorAlert.waitFor({ state: 'visible', timeout: 25_000 }),
    ])
    const hasError = await dsPage.errorAlert.isVisible()
    if (hasError) {
      const msg = await dsPage.errorAlert.textContent()
      throw new Error(`Anlegen fehlgeschlagen (SOAP-Fault?): ${msg?.trim()}`)
    }

    // ── Dialog-Status-Diagnose ───────────────────────────────────────────────
    const dialogStillOpen = await dsPage.dialog.isVisible()
    if (dialogStillOpen) {
      // Dialog ist noch offen → Validierungsfehler? Formular prüfen
      const dialogContent = await dsPage.dialog.textContent()
      console.log('[DIAG] Dialog noch offen. Inhalt:', dialogContent?.slice(0, 500))
      console.log('[SOAP] Alle geloggten Responses:', JSON.stringify(soapLog, null, 2))
      throw new Error(`Dialog nach submitBtn.click() noch offen – Formularvalidierung fehlgeschlagen? Dialog: ${dialogContent?.slice(0, 200)}`)
    }

    // Snackbar vor dem Reload prüfen (verschwindet nach Navigation)
    const snackbarVisible = await dsPage.snackbar.isVisible()
    console.log(`[DIAG] Snackbar sichtbar: ${snackbarVisible}, Text: ${await dsPage.snackbar.textContent().catch(() => '(kein Text)')}`)
    await expect(dsPage.snackbar).toContainText('angelegt', { timeout: 15_000 })

    // Vollständiger Seitenreload: Pinia-Store wird neu initialisiert und lädt
    // frische Daten vom Server. page.goto('#/dataspaces') reicht NICHT aus, da
    // der Hash-Router die aktuelle Route beibehält und den Store nicht resettet.
    await page.reload()
    await dsPage.waitForTable(30_000)
    // Suchfeld nutzen um den Cube unabhängig von Paginierung sichtbar zu machen
    await dsPage.filterByName(name)
    await expect(dsPage.row(name)).toBeVisible({ timeout: 30_000 })

    // ── Löschen (Cleanup im Test selbst) ─────────────────────────────────────────────────
    try {
      await dsPage.deleteBtn(name).click()
      await expect(dsPage.confirmDialog).toBeVisible({ timeout: 10_000 })
      await expect(dsPage.confirmDialog).toContainText(name)
      await dsPage.confirmDeleteBtn.click()

      await expect(dsPage.snackbar).toContainText('gelöscht', { timeout: 15_000 })
      await page.reload()
      await dsPage.waitForTable(30_000)
      await dsPage.filterByName(name)
      await expect(dsPage.row(name)).not.toBeVisible({ timeout: 10_000 })
    } catch (e) {
      // afterAll räumt auf – Fehler trotzdem weiterwerfen
      console.warn(`[test] Cleanup für '${name}' fehlgeschlagen – afterAll übernimmt`)
      throw e
    }
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Test 4 – Datenraum bearbeiten (Anzeigename + Beschreibung)
  // ─────────────────────────────────────────────────────────────────────────

  test('Datenraum bearbeiten (Anzeigename + Beschreibung)', async ({ page }) => {
    const name   = testCubeName(RUN_ID, 'Edit')
    const dsPage = new DataSpacesPage(page)

    await dsPage.goto()
    await dsPage.waitForTable(30_000)

    // ── Setup: Cube anlegen ──────────────────────────────────────────────────
    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill(name)
    await dsPage.selectScope('Shared')
    await dsPage.ownerInput.fill('E2E-Testlauf')
    await dsPage.directoryInput.fill(E2E_CUBE_DIRECTORY)
    await dsPage.submitBtn.click()

    await Promise.race([
      dsPage.dialog.waitFor({ state: 'hidden',  timeout: 25_000 }),
      dsPage.errorAlert.waitFor({ state: 'visible', timeout: 25_000 }),
    ])
    if (await dsPage.errorAlert.isVisible()) {
      throw new Error(`Setup-Anlegen fehlgeschlagen: ${(await dsPage.errorAlert.textContent())?.trim()}`)
    }

    await page.reload()
    await dsPage.waitForTable(30_000)
    await dsPage.filterByName(name)
    await expect(dsPage.row(name)).toBeVisible({ timeout: 30_000 })

    // Details laden abwarten (GetCubeConfiguration-Requests im Hintergrund)
    await dsPage.waitForDetails(30_000)

    try {
      // ── Bearbeiten ───────────────────────────────────────────────────────
      await dsPage.openEditDialog(name)
      await expect(dsPage.dialogTitle).toContainText('Datenraum bearbeiten')

      // Name-Feld muss gesperrt und korrekt vorausgefüllt sein
      await expect(dsPage.nameInput).toBeDisabled()
      await expect(dsPage.nameInput).toHaveValue(name)

      await dsPage.displayNameInput.clear()
      await dsPage.displayNameInput.fill('E2E Anzeigename')

      await dsPage.descriptionTextarea.clear()
      await dsPage.descriptionTextarea.fill('Automatisch erstellter Datenraum vom E2E-Test')

      await dsPage.submitBtn.click()

      await expect(dsPage.dialog).not.toBeVisible({ timeout: 15_000 })
      await expect(dsPage.snackbar).toContainText('gespeichert', { timeout: 10_000 })

      // Store-Update: Anzeigename sofort lokal sichtbar (ohne Server-Reload)
      await expect(dsPage.row(name)).toContainText('E2E Anzeigename')

    } finally {
      // ── Cleanup (auch bei Testfehler) ────────────────────────────────────
      // Neu laden falls Dialog den Zustand verändert hat
      try {
        // Sicherstellen, dass kein Dialog offen ist
        if (await dsPage.dialog.isVisible()) {
          await dsPage.cancelBtn.click()
        }
        await dsPage.filterByName(name)
        await dsPage.deleteBtn(name).click()
        await expect(dsPage.confirmDialog).toBeVisible({ timeout: 10_000 })
        await dsPage.confirmDeleteBtn.click()
        await expect(dsPage.row(name)).not.toBeVisible({ timeout: 15_000 })
      } catch {
        console.warn(`[test] Cleanup für '${name}' fehlgeschlagen – afterAll übernimmt`)
      }
    }
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Test 5 – Löschen abbrechen, dann tatsächlich löschen
  // ─────────────────────────────────────────────────────────────────────────

  test('Lösch-Dialog: Abbrechen lässt Datenraum unberührt', async ({ page }) => {
    const name   = testCubeName(RUN_ID, 'DelCancel')
    const dsPage = new DataSpacesPage(page)

    await dsPage.goto()
    await dsPage.waitForTable(30_000)

    // ── Setup ──────────────────────────────────────────────────────────────────
    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill(name)
    await dsPage.selectScope('Shared')
    await dsPage.directoryInput.fill(E2E_CUBE_DIRECTORY)
    await dsPage.submitBtn.click()

    await Promise.race([
      dsPage.dialog.waitFor({ state: 'hidden',  timeout: 25_000 }),
      dsPage.errorAlert.waitFor({ state: 'visible', timeout: 25_000 }),
    ])
    if (await dsPage.errorAlert.isVisible()) {
      throw new Error(`Setup-Anlegen fehlgeschlagen: ${(await dsPage.errorAlert.textContent())?.trim()}`)
    }

    await page.reload()
    await dsPage.waitForTable(30_000)
    await dsPage.filterByName(name)
    await expect(dsPage.row(name)).toBeVisible({ timeout: 30_000 })

    try {
      // ── Abbrechen-Fluss ──────────────────────────────────────────────────
      await dsPage.deleteBtn(name).click()
      await expect(dsPage.confirmDialog).toBeVisible({ timeout: 10_000 })
      await expect(dsPage.confirmDialog).toContainText('wirklich löschen')

      await dsPage.confirmCancelBtn.click()
      await expect(dsPage.confirmDialog).not.toBeVisible()

      // Cube darf nach dem Abbrechen noch in der Tabelle sein
      await expect(dsPage.row(name)).toBeVisible()

    } finally {
      // ── Cleanup ──────────────────────────────────────────────────────────
      try {
        await dsPage.filterByName(name)
        await dsPage.deleteBtn(name).click()
        await expect(dsPage.confirmDialog).toBeVisible({ timeout: 10_000 })
        await dsPage.confirmDeleteBtn.click()
        await expect(dsPage.row(name)).not.toBeVisible({ timeout: 15_000 })
      } catch {
        console.warn(`[test] Cleanup für '${name}' fehlgeschlagen – afterAll übernimmt`)
      }
    }
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Test 6 – "Details neu laden"-Button (read-only)
  // ─────────────────────────────────────────────────────────────────────────

  test('"Details neu laden"-Button startet neuen Detail-Fetch', async ({ page }) => {
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable(30_000)

    // Erst auf das Ende des initialen Detail-Loads warten
    await dsPage.waitForDetails(30_000)
    await expect(dsPage.reloadDetailsBtn).not.toBeDisabled()

    // Klick → Button sollte kurz deaktiviert sein (loadingDetails = true)
    await dsPage.reloadDetailsBtn.click()

    // Nach Abschluss des Reloads wieder aktiv
    await dsPage.waitForDetails()
    await expect(dsPage.reloadDetailsBtn).not.toBeDisabled()
  })
})
