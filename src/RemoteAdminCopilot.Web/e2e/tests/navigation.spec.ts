import { expect, test } from '@playwright/test'
import { setupSoapMocks } from '../fixtures/mock-routes'

/**
 * Navigation – prüft App-Bar, Sidebar-Links und Routing.
 *
 * Diese Tests benötigen keine Datentabelle; der SOAP-Mock wird
 * trotzdem eingerichtet, damit das initiale store.load() nicht fehlschlägt.
 */
test.describe('Navigation', () => {
  test.beforeEach(async ({ page }) => {
    await setupSoapMocks(page)
  })

  test('App-Bar zeigt Titel und Untertitel', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('RemoteAdmin Copilot')).toBeVisible()
    await expect(page.getByText('Infonea Cube Server')).toBeVisible()
  })

  test('Startseite leitet auf #/dataspaces weiter', async ({ page }) => {
    await page.goto('/')
    await expect(page).toHaveURL(/#\/dataspaces/)
  })

  test('Sidebar enthält Links zu Datenräume und Verbindungen', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: /Datenr.ume/ })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Verbindungen' })).toBeVisible()
  })

  test('Klick auf "Verbindungen" öffnet den Platzhalter', async ({ page }) => {
    await page.goto('/#/dataspaces')
    await page.getByRole('link', { name: 'Verbindungen' }).click()
    await expect(page).toHaveURL(/#\/connections/)
    await expect(page.getByText('Noch nicht implementiert')).toBeVisible()
  })

  test('Navigation zurück zu Datenräumen', async ({ page }) => {
    await page.goto('/#/connections')
    await page.getByRole('link', { name: /Datenr.ume/ }).click()
    await expect(page).toHaveURL(/#\/dataspaces/)
    await expect(page.getByRole('heading', { name: 'Datenräume', level: 1 })).toBeVisible()
  })

  test('Direkt auf #/connections navigieren', async ({ page }) => {
    await page.goto('/#/connections')
    await expect(page).toHaveURL(/#\/connections/)
    await expect(page.getByText('Noch nicht implementiert')).toBeVisible()
  })
})
