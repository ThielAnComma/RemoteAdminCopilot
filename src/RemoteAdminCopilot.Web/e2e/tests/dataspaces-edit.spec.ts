import { expect, test } from '@playwright/test'
import { setupSoapMocks } from '../fixtures/mock-routes'
import { DataSpacesPage } from '../pages/dataspaces.page'

/**
 * DataSpacesView – Datenraum bearbeiten.
 *
 * Prüft: Dialog im Edit-Modus (gesperrte Felder, Vorausfüllung),
 * Änderungen speichern und Abbrechen.
 *
 * Im Edit-Modus wird updateCubeDetails() → SetCubeConfiguration aufgerufen.
 * Das SOAP-Mock gibt SOAP_SUCCESS zurück.
 */
test.describe('Datenräume – Bearbeiten', () => {
  let dsPage: DataSpacesPage

  test.beforeEach(async ({ page }) => {
    await setupSoapMocks(page)
    dsPage = new DataSpacesPage(page)
    await dsPage.goto()
    await dsPage.waitForTable()
    // Details abwarten, damit der Dialog mit Anzeigename / Beschreibung vorausgefüllt ist
    await dsPage.waitForDetails()
    await dsPage.openEditDialog('SalesCube')
  })

  // ── Dialog-Metadaten ───────────────────────────────────────────────────────

  test('Dialogtitel ist "Datenraum bearbeiten"', async () => {
    await expect(dsPage.dialogTitle).toContainText('Datenraum bearbeiten')
  })

  // ── Gesperrte Felder im Edit-Modus ────────────────────────────────────────

  test('Name-Feld ist gesperrt und zeigt den Cube-Namen', async () => {
    await expect(dsPage.nameInput).toBeDisabled()
    await expect(dsPage.nameInput).toHaveValue('SalesCube')
  })

  test('Scope-Auswahl ist gesperrt', async () => {
    await expect(dsPage.scopeCombobox).toBeDisabled()
  })

  // ── Vorausgefüllte Felder ─────────────────────────────────────────────────

  test('Anzeigename ist sichtbar und vorausgefüllt', async () => {
    await expect(dsPage.displayNameInput).toBeVisible()
    await expect(dsPage.displayNameInput).toHaveValue('Vertrieb')
  })

  test('Beschreibung ist sichtbar und vorausgefüllt', async () => {
    await expect(dsPage.descriptionTextarea).toBeVisible()
    await expect(dsPage.descriptionTextarea).toHaveValue('Verkaufsdaten und Umsatzberichte')
  })

  test('Owner-Feld ist vorausgefüllt', async () => {
    await expect(dsPage.ownerInput).toHaveValue('admin')
  })

  // ── Speichern ─────────────────────────────────────────────────────────────

  test('Speichern schließt den Dialog', async () => {
    await dsPage.displayNameInput.clear()
    await dsPage.displayNameInput.fill('Vertrieb International')
    await dsPage.submitBtn.click()
    await expect(dsPage.dialog).not.toBeVisible({ timeout: 8_000 })
  })

  test('Speichern zeigt Erfolgs-Snackbar', async () => {
    await dsPage.displayNameInput.clear()
    await dsPage.displayNameInput.fill('Vertrieb International')
    await dsPage.submitBtn.click()
    await expect(dsPage.snackbar).toContainText('Datenraum gespeichert', { timeout: 8_000 })
  })

  test('Änderung ist nach dem Speichern lokal sichtbar (Store-Update)', async () => {
    await dsPage.displayNameInput.clear()
    await dsPage.displayNameInput.fill('Vertrieb International')
    await dsPage.submitBtn.click()
    await expect(dsPage.dialog).not.toBeVisible({ timeout: 8_000 })
    // Store aktualisiert cubeDetails[SalesCube].displayName sofort lokal
    await expect(dsPage.row('SalesCube')).toContainText('Vertrieb International')
  })

  // ── Abbrechen ─────────────────────────────────────────────────────────────

  test('Abbrechen schließt den Dialog ohne Speichern', async () => {
    await dsPage.displayNameInput.clear()
    await dsPage.displayNameInput.fill('NichtGespeicherterName')
    await dsPage.cancelBtn.click()
    await expect(dsPage.dialog).not.toBeVisible()
    // Ursprünglicher Anzeigename in der Tabelle
    await expect(dsPage.row('SalesCube')).toContainText('Vertrieb')
  })
})
