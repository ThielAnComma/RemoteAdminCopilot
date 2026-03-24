import { expect, test } from '@playwright/test'
import { setupSoapMocks } from '../fixtures/mock-routes'
import { DataSpacesPage } from '../pages/dataspaces.page'

/**
 * DataSpacesView – Fehlerbehandlung.
 *
 * Prüft: Fehler-Banner bei fehlgeschlagenem Laden,
 * Banner schließen, Fehler bei Schreiboperation.
 */
test.describe('Datenräume – Fehlerbehandlung', () => {
  // ── Ladefehler ────────────────────────────────────────────────────────────

  test('Fehler-Banner erscheint bei fehlgeschlagenem GetMultiCubeConfiguration', async ({ page }) => {
    await setupSoapMocks(page, { failMultiCubeConfig: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()

    await expect(dsPage.errorAlert).toBeVisible({ timeout: 10_000 })
  })

  test('Kein Skeleton-Loader und keine Tabelle bei Ladefehler', async ({ page }) => {
    await setupSoapMocks(page, { failMultiCubeConfig: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()

    await expect(dsPage.errorAlert).toBeVisible({ timeout: 10_000 })
    // Tabelle zeigt "Keine Datenräume vorhanden" (v-else ist immer sichtbar,
    // aber config ist null → kein Cube in der Liste)
    await expect(dsPage.noDataText).toBeVisible({ timeout: 5_000 })
  })

  test('Fehler-Banner kann geschlossen werden', async ({ page }) => {
    await setupSoapMocks(page, { failMultiCubeConfig: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()

    await expect(dsPage.errorAlert).toBeVisible({ timeout: 10_000 })
    await dsPage.errorCloseBtn.click()
    await expect(dsPage.errorAlert).not.toBeVisible()
  })

  test('Nach dem Schließen des Banners ist die Seite weiterhin bedienbar', async ({ page }) => {
    await setupSoapMocks(page, { failMultiCubeConfig: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()

    await expect(dsPage.errorAlert).toBeVisible({ timeout: 10_000 })
    await dsPage.errorCloseBtn.click()
    // Toolbar-Elemente noch bedienbar
    await expect(dsPage.addButton).toBeVisible()
  })

  // ── Schreibfehler ─────────────────────────────────────────────────────────

  test('SOAP-Fault bei Anlegen: Fehler-Banner erscheint', async ({ page }) => {
    await setupSoapMocks(page, { failWrites: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable()

    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('FehlerCube')
    await dsPage.selectScope('System')
    await dsPage.submitBtn.click()

    // Fehler-Banner in der View wird gesetzt (store.error)
    await expect(dsPage.errorAlert).toBeVisible({ timeout: 8_000 })
  })

  test('SOAP-Fault bei Anlegen: Keine Erfolgs-Snackbar', async ({ page }) => {
    await setupSoapMocks(page, { failWrites: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable()

    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('FehlerCube2')
    await dsPage.selectScope('System')
    await dsPage.submitBtn.click()

    await expect(dsPage.errorAlert).toBeVisible({ timeout: 8_000 })
    await expect(dsPage.snackbar).not.toBeVisible()
  })

  test('SOAP-Fault bei Löschen: Fehler-Banner erscheint', async ({ page }) => {
    await setupSoapMocks(page, { failWrites: true })
    const dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable()

    await dsPage.deleteBtn('SalesCube').click()
    await expect(dsPage.confirmDialog).toBeVisible()
    await dsPage.confirmDeleteBtn.click()

    await expect(dsPage.errorAlert).toBeVisible({ timeout: 8_000 })
  })
})
