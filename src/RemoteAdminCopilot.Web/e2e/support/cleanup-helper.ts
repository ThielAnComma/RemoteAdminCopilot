import { expect, type Page } from '@playwright/test'
import { DataSpacesPage } from '../pages/dataspaces.page'

/**
 * Präfix für alle vom E2E-Test erzeugten Entitäten.
 *
 * SICHERHEITSREGEL: Cleanup-Funktionen löschen AUSSCHLIESSLICH Objekte,
 * deren Name exakt mit diesem Präfix beginnt. Alle anderen Daten bleiben
 * garantiert unberührt.
 */
export const E2E_PREFIX = 'E2ETest_'

/**
 * Erzeugt einen eindeutigen Datenraum-Namen für einen Testlauf.
 *
 * Format: E2ETest_{runId}_{suffix}
 *
 * @param runId   Eindeutige Run-ID pro Testlauf (z.B. Date.now().toString(36))
 * @param suffix  Kurze Beschreibung des Testzwecks (z.B. 'Create', 'Edit')
 */
export function testCubeName(runId: string, suffix: string): string {
  return `${E2E_PREFIX}${runId}_${suffix}`
}

/**
 * Löscht alle Datenräume mit dem E2E_PREFIX über die App-UI.
 *
 * Wird in beforeAll (Bereinigung von Vorläufen) und afterAll (Sicherheitsnetz)
 * aufgerufen. Jede Löschung wird einzeln bestätigt und abgewartet.
 *
 * Sicherheitsgarantien:
 *   - Nur Datenräume, deren Name EXAKT mit E2E_PREFIX beginnt, werden gelöscht
 *   - Die Prüfung erfolgt anhand der ersten Tabellenspalte (Name), nicht des
 *     Zeilentexts (verhindert False Positives durch Beschreibungen)
 *   - Doppelprüfung vor jedem Löschvorgang
 *
 * @param page Playwright-Page (navigiert zu /#/dataspaces)
 * @returns    Liste der gelöschten Cube-Namen
 */
export async function cleanupE2ETestCubes(page: Page): Promise<string[]> {
  const dsPage = new DataSpacesPage(page)
  await dsPage.goto()
  await dsPage.waitForTable(30_000)  // NTLM + Seitenaufbau können länger dauern

  // Suchfeld auf den E2E-Präfix setzen – durch Paginierung ausgeblendete Test-Cubes
  // werden so auf die sichtbare erste Seite gefiltert.
  await dsPage.filterByName(E2E_PREFIX)

  const deleted: string[] = []

  // Schleife: nach jeder Löschung die Tabelle neu auswerten (Row-Indizes verschieben sich)
  let found = true
  while (found) {
    found = false

    const rows  = dsPage.tableBody.locator('tr')
    const count = await rows.count()

    for (let i = 0; i < count; i++) {
      // Name aus der ersten Spalte lesen (nicht den gesamten Zeilentext)
      const nameCell = rows.nth(i).locator('td').first()
      const name     = (await nameCell.textContent())?.trim() ?? ''

      if (!name.startsWith(E2E_PREFIX)) continue

      // Doppelter Sicherheitscheck vor der Löschoperation
      if (!name.startsWith(E2E_PREFIX)) {
        throw new Error(
          `[cleanupE2ETestCubes] Sicherheitsverletzung: '${name}' beginnt nicht mit '${E2E_PREFIX}' – Abbruch`,
        )
      }

      console.log(`  [cleanup] Lösche veralteten Test-Cube: ${name}`)

      const rowLocator = dsPage.row(name)

      await dsPage.deleteBtn(name).click()
      await expect(dsPage.confirmDialog).toBeVisible({ timeout: 10_000 })

      // Sicherstellen, dass der Dialog den richtigen Cube benennt
      await expect(dsPage.confirmDialog).toContainText(name)

      await dsPage.confirmDeleteBtn.click()

      // Warten bis die Zeile aus der Tabelle verschwindet
      await rowLocator.waitFor({ state: 'hidden', timeout: 20_000 })

      deleted.push(name)
      found = true
      break // Schleife neu starten – Tabelle wurde aktualisiert
    }
  }

  return deleted
}
