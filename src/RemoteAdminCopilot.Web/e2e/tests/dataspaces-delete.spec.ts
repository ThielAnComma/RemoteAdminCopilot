import { expect, test } from '@playwright/test'
import { DEFAULT_CUBES, multiCubeConfigXml } from '../fixtures/soap-responses'
import { setupSoapMocks } from '../fixtures/mock-routes'
import { DataSpacesPage } from '../pages/dataspaces.page'

/**
 * DataSpacesView – Datenraum löschen.
 *
 * Prüft: Bestätigungsdialog erscheint, Abbrechen ohne Aktion,
 * Bestätigen löst Löschvorgang aus (Snackbar + Cube verschwindet aus Tabelle).
 */
test.describe('Datenräume – Löschen', () => {
  let dsPage: DataSpacesPage

  test.beforeEach(async ({ page }) => {
    await setupSoapMocks(page)
    dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable()
  })

  // ── Bestätigungsdialog ────────────────────────────────────────────────────

  test('Klick auf Löschen-Button öffnet Bestätigungsdialog', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await expect(dsPage.confirmDialog).toBeVisible()
  })

  test('Bestätigungsdialog enthält Titel "Datenraum löschen"', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await expect(dsPage.confirmDialog.getByText('Datenraum löschen')).toBeVisible()
  })

  test('Bestätigungsdialog nennt den Cube-Namen in der Meldung', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await expect(dsPage.confirmDialog).toContainText('SalesCube')
  })

  test('Bestätigungsdialog enthält "wirklich löschen"', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await expect(dsPage.confirmDialog).toContainText('wirklich löschen')
  })

  // ── Abbrechen ─────────────────────────────────────────────────────────────

  test('Abbrechen schließt den Bestätigungsdialog ohne Aktion', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await expect(dsPage.confirmDialog).toBeVisible()
    await dsPage.confirmCancelBtn.click()
    await expect(dsPage.confirmDialog).not.toBeVisible()
    // Cube noch in der Tabelle
    await expect(dsPage.row('SalesCube')).toBeVisible()
  })

  // ── Bestätigen / Löschen ──────────────────────────────────────────────────

  test('Bestätigen schließt den Bestätigungsdialog', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await dsPage.confirmDeleteBtn.click()
    await expect(dsPage.confirmDialog).not.toBeVisible({ timeout: 8_000 })
  })

  test('Bestätigen zeigt Erfolgs-Snackbar mit Cube-Name', async () => {
    await dsPage.deleteBtn('SalesCube').click()
    await dsPage.confirmDeleteBtn.click()
    await expect(dsPage.snackbar).toContainText('SalesCube', { timeout: 8_000 })
    await expect(dsPage.snackbar).toContainText('gelöscht')
  })

  test('Cube verschwindet nach dem Löschen aus der Tabelle', async ({ page }) => {
    // Beim Reload nach dem Löschen nur noch HRCube zurückgeben
    // Erste GetMCC-Anfrage (initialer Load): DEFAULT_CUBES
    // Zweite Anfrage (reloadConfig nach Delete): nur HRCube
    await page.route(
      '**/adminservice.asmx/GetMultiCubeConfiguration',
      route => route.fulfill({
        status:      200,
        contentType: 'text/xml; charset=utf-8',
        body:        multiCubeConfigXml([DEFAULT_CUBES[1]]),  // nur HRCube
      }),
      { times: 1 },  // diese Antwort gilt nur für den Reload-Call
    )

    await dsPage.deleteBtn('SalesCube').click()
    await dsPage.confirmDeleteBtn.click()

    await expect(dsPage.snackbar).toContainText('gelöscht', { timeout: 8_000 })
    await expect(dsPage.row('SalesCube')).not.toBeVisible({ timeout: 5_000 })
    await expect(dsPage.row('HRCube')).toBeVisible()
  })
})
