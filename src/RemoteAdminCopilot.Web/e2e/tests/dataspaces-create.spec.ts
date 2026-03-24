import { expect, test } from '@playwright/test'
import { DEFAULT_CUBES, multiCubeConfigXml } from '../fixtures/soap-responses'
import { setupSoapMocks } from '../fixtures/mock-routes'
import { DataSpacesPage } from '../pages/dataspaces.page'

/**
 * DataSpacesView – Datenraum anlegen.
 *
 * Prüft: Dialog öffnen, Formularfelder, Validierung, Abbrechen
 * und erfolgreichen Anlage-Vorgang.
 */
test.describe('Datenräume – Anlegen', () => {
  let dsPage: DataSpacesPage

  test.beforeEach(async ({ page }) => {
    await setupSoapMocks(page)
    dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable()
  })

  // ── Dialog öffnen ──────────────────────────────────────────────────────────

  test('Klick auf "Neuer Datenraum" öffnet den Dialog', async () => {
    await dsPage.openCreateDialog()
    await expect(dsPage.dialog).toBeVisible()
  })

  test('Dialogtitel ist "Neuer Datenraum"', async () => {
    await dsPage.openCreateDialog()
    await expect(dsPage.dialogTitle).toContainText('Neuer Datenraum')
  })

  // ── Felder im Anlegen-Modus ────────────────────────────────────────────────

  test('Name-Feld ist aktiv', async () => {
    await dsPage.openCreateDialog()
    await expect(dsPage.nameInput).toBeEnabled()
  })

  test('Scope-Auswahl ist aktiv', async () => {
    await dsPage.openCreateDialog()
    await expect(dsPage.scopeCombobox).toBeEnabled()
  })

  test('Anzeigename und Beschreibung sind im Anlegen-Modus nicht sichtbar', async () => {
    await dsPage.openCreateDialog()
    await expect(dsPage.displayNameInput).not.toBeVisible()
    await expect(dsPage.descriptionTextarea).not.toBeVisible()
  })

  // ── Formularvalidierung ────────────────────────────────────────────────────

  test('Absenden ohne Namen zeigt Pflichtfeld-Fehler', async () => {
    await dsPage.openCreateDialog()
    await dsPage.submitBtn.click()
    await expect(dsPage.dialog.getByText('Pflichtfeld')).toBeVisible()
    // Dialog bleibt offen
    await expect(dsPage.dialog).toBeVisible()
  })

  test('Leerzeichen im Namen werden abgelehnt', async () => {
    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('Name mit Leerzeichen')
    await dsPage.submitBtn.click()
    await expect(dsPage.dialog.getByText('Keine Leerzeichen erlaubt')).toBeVisible()
  })

  test('Gültiger Name ohne Leerzeichen besteht Validierung', async () => {
    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('GültigerName')
    await dsPage.submitBtn.click()
    // Kein Validierungsfehler sichtbar
    await expect(dsPage.dialog.getByText('Keine Leerzeichen erlaubt')).not.toBeVisible()
  })

  // ── Abbrechen ─────────────────────────────────────────────────────────────

  test('Abbrechen schließt den Dialog ohne Aktion', async () => {
    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('ZuVerwerfenderCube')
    await dsPage.cancelBtn.click()
    await expect(dsPage.dialog).not.toBeVisible()
    // Kein neuer Cube in der Tabelle
    await expect(dsPage.row('ZuVerwerfenderCube')).not.toBeVisible()
  })

  // ── Erfolgreiche Anlage ────────────────────────────────────────────────────

  test('Erfolgreiche Anlage: Dialog schließt sich', async ({ page }) => {
    // GetMultiCubeConfiguration: beim Reload nach dem Schreiben neuen Cube zurückgeben
    let callCount = 0
    await page.route('**/adminservice.asmx/GetMultiCubeConfiguration', route => {
      callCount++
      const cubes =
        callCount > 1
          ? [...DEFAULT_CUBES, { name: 'NeuerCube', scope: 'System' as const, owner: 'dev', nonListable: false }]
          : DEFAULT_CUBES
      return route.fulfill({
        status:      200,
        contentType: 'text/xml; charset=utf-8',
        body:        multiCubeConfigXml(cubes),
      })
    })

    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('NeuerCube')
    await dsPage.selectScope('System')
    await dsPage.ownerInput.fill('dev')
    await dsPage.submitBtn.click()

    await expect(dsPage.dialog).not.toBeVisible({ timeout: 8_000 })
  })

  test('Erfolgreiche Anlage: Erfolgs-Snackbar erscheint', async ({ page }) => {
    let callCount = 0
    await page.route('**/adminservice.asmx/GetMultiCubeConfiguration', route => {
      callCount++
      const cubes =
        callCount > 1
          ? [...DEFAULT_CUBES, { name: 'NeuerCube2', scope: 'System' as const, owner: '', nonListable: false }]
          : DEFAULT_CUBES
      return route.fulfill({
        status:      200,
        contentType: 'text/xml; charset=utf-8',
        body:        multiCubeConfigXml(cubes),
      })
    })

    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('NeuerCube2')
    await dsPage.selectScope('System')
    await dsPage.submitBtn.click()

    await expect(dsPage.snackbar).toContainText('Datenraum angelegt', { timeout: 8_000 })
  })

  test('Erfolgreiche Anlage: neuer Cube erscheint in der Tabelle', async ({ page }) => {
    let callCount = 0
    await page.route('**/adminservice.asmx/GetMultiCubeConfiguration', route => {
      callCount++
      // callCount=1 = erster Aufruf durch diesen Handler = Reload nach dem Schreiben
      // → neuer Cube bereits zurückgeben
      const cubes =
        callCount >= 1
          ? [...DEFAULT_CUBES, { name: 'NeuerCube3', scope: 'Shared' as const, owner: '', nonListable: false }]
          : DEFAULT_CUBES
      return route.fulfill({
        status:      200,
        contentType: 'text/xml; charset=utf-8',
        body:        multiCubeConfigXml(cubes),
      })
    })

    await dsPage.openCreateDialog()
    await dsPage.nameInput.fill('NeuerCube3')
    await dsPage.selectScope('Shared')
    await dsPage.submitBtn.click()

    await expect(dsPage.dialog).not.toBeVisible({ timeout: 8_000 })
    await expect(dsPage.row('NeuerCube3')).toBeVisible({ timeout: 5_000 })
  })
})
