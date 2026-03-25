import { type Locator, type Page } from '@playwright/test'

/**
 * Page Object Model für die DataSpacesView.
 *
 * Kapselt alle Selektoren und häufig verwendete Aktionen,
 * sodass die Tests selbst frei von Selector-Strings bleiben.
 *
 * Vuetify 3 – wichtige Rendering-Details:
 *   • v-text-field:  Echter <input> mit aria-labelledby → getByLabel() funktioniert
 *   • v-select:      <div role="combobox"> mit aria-labelledby → getByLabel() öffnet
 *                    den Dropdown; Optionen via getByRole('option')
 *   • v-dialog:      Teleport nach <body> → immer nur EINE geöffnet (v-if-gesteuert)
 *   • v-snackbar:    .v-snackbar__content
 *   • v-alert:       .v-alert – close-Button ist erster .v-btn darin
 */
export class DataSpacesPage {
  readonly page: Page

  // ── Toolbar ──────────────────────────────────────────────────────────────
  readonly pageHeading:     Locator
  readonly searchInput:     Locator
  readonly addButton:       Locator
  readonly reloadDetailsBtn: Locator

  // ── Tabelle ──────────────────────────────────────────────────────────────
  readonly tableCard:  Locator
  readonly tableBody:  Locator
  readonly noDataText: Locator

  // ── Fehler-Banner ─────────────────────────────────────────────────────────
  readonly errorAlert:    Locator
  readonly errorCloseBtn: Locator

  // ── Erfolgs-Snackbar ──────────────────────────────────────────────────────
  readonly snackbar: Locator

  // ── Anlegen / Bearbeiten Dialog ───────────────────────────────────────────
  readonly dialog:              Locator
  readonly dialogTitle:         Locator
  readonly nameInput:           Locator
  readonly scopeCombobox:       Locator
  readonly ownerInput:          Locator
  readonly directoryInput:      Locator
  readonly displayNameInput:    Locator
  readonly descriptionTextarea: Locator
  readonly cancelBtn:           Locator
  readonly submitBtn:           Locator

  // ── Lösch-Bestätigungsdialog ──────────────────────────────────────────────
  readonly confirmDialog:    Locator
  readonly confirmDeleteBtn: Locator
  readonly confirmCancelBtn: Locator

  constructor(page: Page) {
    this.page = page

    // Toolbar
    this.pageHeading      = page.getByRole('heading', { name: 'Datenräume', level: 1 })
    this.searchInput      = page.getByRole('textbox', { name: 'Suchen…' })
    this.addButton        = page.getByRole('button', { name: 'Neuer Datenraum' })
    this.reloadDetailsBtn = page.getByTitle('Details neu laden')

    // Tabelle
    this.tableCard  = page.locator('.v-card:has(.v-data-table)')
    this.tableBody  = page.locator('.v-data-table tbody')
    this.noDataText = page.locator('.v-data-table td').getByText('Keine Datenräume vorhanden')

    // Fehler-Banner – erstes .v-btn darin ist der Schließen-Button
    this.errorAlert    = page.locator('.v-alert')
    this.errorCloseBtn = page.locator('.v-alert').locator('.v-btn').first()

    // Snackbar
    this.snackbar = page.locator('.v-snackbar')

    // Dialog (Anlegen / Bearbeiten) – immer nur einer offen (v-if)
    this.dialog              = page.locator('.v-dialog .v-card')
    this.dialogTitle         = page.locator('.v-dialog .v-card-title')
    this.nameInput           = page.locator('.v-dialog').getByLabel('Name', { exact: true })
    this.scopeCombobox       = page.locator('.v-dialog').getByLabel('Scope')
    this.ownerInput          = page.locator('.v-dialog').getByLabel('Owner')
    this.directoryInput      = page.locator('.v-dialog').getByLabel('Verzeichnis')
    this.displayNameInput    = page.locator('.v-dialog').getByLabel('Anzeigename')
    this.descriptionTextarea = page.locator('.v-dialog').getByLabel('Beschreibung')
    this.cancelBtn           = page.locator('.v-dialog').getByRole('button', { name: 'Abbrechen' })
    this.submitBtn           = page.locator('.v-dialog').getByRole('button', { name: /Anlegen|Speichern/ })

    // Bestätigungsdialog (ConfirmDialog.vue)
    // Title-Prop "Datenraum löschen" steht im v-card-title
    this.confirmDialog    = page.locator('.v-dialog:has-text("Datenraum löschen")')
    this.confirmDeleteBtn = this.confirmDialog.getByRole('button', { name: 'Löschen' })
    this.confirmCancelBtn = this.confirmDialog.getByRole('button', { name: 'Abbrechen' })
  }

  // ── Navigation ────────────────────────────────────────────────────────────

  async goto(): Promise<void> {
    // Kein führendes '/' – '#/dataspaces' ist ein reines Fragment und wird
    // von Playwright relativ zur baseURL aufgelöst (new URL('#/dataspaces', baseURL)).
    // Damit funktioniert das sowohl mit http://localhost:5173 (Mock-Tests) als
    // auch mit https://host/InfoneaCubeServer/remoteadmin/ (Real-Server-Tests).
    await this.page.goto('#/dataspaces')
  }

  // ── Warte-Helfer ──────────────────────────────────────────────────────────

  /** Wartet, bis die Datentabelle sichtbar ist (GetMultiCubeConfiguration abgeschlossen). */
  async waitForTable(timeout = 10_000): Promise<void> {
    await this.tableCard.waitFor({ state: 'visible', timeout })
  }

  /** Wartet, bis alle Skeleton-Loader aus den Detailspalten verschwunden sind. */
  async waitForDetails(timeout = 10_000): Promise<void> {
    // Skeleton-Loader sind vorhanden während loadingDetails=true
    const skeletons = this.page.locator('.v-data-table .v-skeleton-loader')
    await skeletons.first().waitFor({ state: 'hidden', timeout }).catch(() => {
      // Keine Skeletons vorhanden → Details bereits geladen oder keine Cubes
    })
  }

  // ── Tabellen-Helfer ───────────────────────────────────────────────────────
  /**
   * Filtert die Tabelle über das Suchfeld.
   *
   * WICHTIG für Real-Server-Tests: Vuetify paginiert standardmäßig auf 10 Einträge
   * pro Seite. Ein neu angelegter Cube kann je nach alphabetischer Reihenfolge und
   * Gesamtanzahl auf einer späteren Seite liegen. Durch Vorfiltern mit dem Cube-Namen
   * wird er unabhängig von Seite und Position sofort sichtbar.
   */
  async filterByName(term: string): Promise<void> {
    await this.searchInput.fill(term)
    // Kurze Pause damit Vuetifys client-seitiger Filter greift
    await this.page.waitForTimeout(300)
  }

  /** Setzt das Suchfeld zurück (zeigt wieder alle Einträge). */
  async clearFilter(): Promise<void> {
    await this.searchInput.clear()
    await this.page.waitForTimeout(300)
  }
  /** Gibt die Tabellenzeile für einen bestimmten Cube zurück. */
  row(cubeName: string): Locator {
    return this.tableBody.locator('tr').filter({ hasText: cubeName })
  }

  /** Bearbeiten-Button (Stift-Icon) in einer Cube-Zeile. */
  editBtn(cubeName: string): Locator {
    return this.row(cubeName).getByTitle('Bearbeiten')
  }

  /** Löschen-Button (Papierkorb-Icon) in einer Cube-Zeile. */
  deleteBtn(cubeName: string): Locator {
    return this.row(cubeName).getByTitle('Löschen')
  }

  // ── Dialog-Aktionen ───────────────────────────────────────────────────────

  /** Klickt auf "Neuer Datenraum" und wartet bis der Dialog sichtbar ist. */
  async openCreateDialog(): Promise<void> {
    await this.addButton.click()
    await this.dialog.waitFor({ state: 'visible' })
  }

  /** Klickt auf den Bearbeiten-Button des angegebenen Cubes und wartet auf den Dialog. */
  async openEditDialog(cubeName: string): Promise<void> {
    await this.editBtn(cubeName).click()
    await this.dialog.waitFor({ state: 'visible' })
  }

  /**
   * Wählt einen Scope im v-select aus:
   *   1. Öffnet das Dropdown durch Klick auf das Combobox-Element
   *   2. Klickt die gewünschte Option in der erscheinenden Overlay-Liste
   */
  async selectScope(scopeValue: string): Promise<void> {
    // Das Klicken auf das combobox-Input wird von Vuetifys data-no-activator-Overlay
    // abgefangen. Stattdessen das umschließende .v-field-Element anklicken.
    const scopeField = this.page.locator('.v-dialog .v-field:has(input[role="combobox"])')
    await scopeField.click()
    // Optionen erscheinen in einem Vuetify v-overlay außerhalb des Dialogs
    await this.page.getByRole('option', { name: scopeValue }).click()
  }
}
