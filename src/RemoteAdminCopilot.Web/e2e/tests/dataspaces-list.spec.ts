import { expect, test } from '@playwright/test'
import { setupSoapMocks } from '../fixtures/mock-routes'
import { DataSpacesPage } from '../pages/dataspaces.page'

/**
 * DataSpacesView – Tabelle.
 *
 * Prüft: initiales Laden, Skeleton-Loader, Tabelleninhalt,
 * Spalten-Rendering (Scope-Chip, NonListable-Icon, Strich bei leerem Wert),
 * Suchfunktion und Toolbar-Schaltflächen.
 */
test.describe('Datenräume – Tabelle', () => {
  let dsPage: DataSpacesPage

  test.beforeEach(async ({ page }) => {
    await setupSoapMocks(page)
    dsPage = new DataSpacesPage(page)
    await dsPage.goto()
  })

  test('Seitenüberschrift "Datenräume" ist sichtbar', async () => {
    await expect(dsPage.pageHeading).toBeVisible()
  })

  test('Untertitel ist sichtbar', async ({ page }) => {
    await expect(
      page.getByText('Verwaltung der MultiCube-Datenräume'),
    ).toBeVisible()
  })

  test('Tabelle erscheint nach dem Laden', async () => {
    await dsPage.waitForTable()
    await expect(dsPage.tableCard).toBeVisible()
  })

  test('Beide Cubes sind in der Tabelle sichtbar', async () => {
    await dsPage.waitForTable()
    await expect(dsPage.row('SalesCube')).toBeVisible()
    await expect(dsPage.row('HRCube')).toBeVisible()
  })

  test('Anzeigename wird nach dem Detail-Load befüllt', async () => {
    await dsPage.waitForTable()
    await dsPage.waitForDetails()
    await expect(dsPage.row('SalesCube')).toContainText('Vertrieb')
  })

  test('Beschreibung wird nach dem Detail-Load befüllt', async () => {
    await dsPage.waitForTable()
    await dsPage.waitForDetails()
    await expect(dsPage.row('SalesCube')).toContainText('Verkaufsdaten')
  })

  test('Cube ohne Details zeigt Gedankenstriche', async () => {
    await dsPage.waitForTable()
    await dsPage.waitForDetails()
    // HRCube hat displayName=null und description=null
    const hrRow = dsPage.row('HRCube')
    // Mindestens ein "—" in der Zeile
    await expect(hrRow.getByText('—').first()).toBeVisible()
  })

  test('Scope-Chips zeigen korrekten Wert und Farbe', async () => {
    await dsPage.waitForTable()
    await expect(dsPage.row('SalesCube').getByText('System')).toBeVisible()
    await expect(dsPage.row('HRCube').getByText('Private')).toBeVisible()
  })

  test('NonListable-Icon: SalesCube ist listable (Auge offen)', async () => {
    await dsPage.waitForTable()
    await expect(dsPage.row('SalesCube').getByTitle('Listable')).toBeVisible()
  })

  test('NonListable-Icon: HRCube ist non-listable (Auge geschlossen)', async () => {
    await dsPage.waitForTable()
    await expect(dsPage.row('HRCube').getByTitle('NonListable')).toBeVisible()
  })

  test('Suchfeld filtert Tabellenzeilen', async () => {
    await dsPage.waitForTable()
    await dsPage.searchInput.fill('Sales')
    await expect(dsPage.row('SalesCube')).toBeVisible()
    await expect(dsPage.row('HRCube')).not.toBeVisible()
  })

  test('Suchfeld leeren zeigt wieder alle Zeilen', async () => {
    await dsPage.waitForTable()
    await dsPage.searchInput.fill('Sales')
    await dsPage.searchInput.clear()
    await expect(dsPage.row('SalesCube')).toBeVisible()
    await expect(dsPage.row('HRCube')).toBeVisible()
  })

  test('Suche nach nicht vorhandenem Cube zeigt "Keine Datenräume vorhanden"', async () => {
    await dsPage.waitForTable()
    await dsPage.searchInput.fill('NichtVorhanden')
    await expect(dsPage.noDataText).toBeVisible()
  })

  test('"Details neu laden"-Button ist nach dem Laden aktiv', async () => {
    await dsPage.waitForTable()
    await dsPage.waitForDetails()
    await expect(dsPage.reloadDetailsBtn).not.toBeDisabled()
  })

  test('Jede Zeile hat Bearbeiten- und Löschen-Button', async () => {
    await dsPage.waitForTable()
    await expect(dsPage.editBtn('SalesCube')).toBeVisible()
    await expect(dsPage.deleteBtn('SalesCube')).toBeVisible()
    await expect(dsPage.editBtn('HRCube')).toBeVisible()
    await expect(dsPage.deleteBtn('HRCube')).toBeVisible()
  })
})
