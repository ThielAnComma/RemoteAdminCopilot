import type { Page } from '@playwright/test'
import {
  DEFAULT_CUBES,
  DEFAULT_DETAILS,
  SOAP_FAULT,
  SOAP_SUCCESS,
  cubeConfigXml,
  multiCubeConfigXml,
  type MockCube,
  type MockCubeDetails,
} from './soap-responses'

// ── Optionen ─────────────────────────────────────────────────────────────────

export interface SoapMockOptions {
  /** Liste der Cubes, die GetMultiCubeConfiguration zurückgibt. */
  cubes?: MockCube[]
  /** Anzeigename / Beschreibung je Cube-Name (Schlüssel = cubeName). */
  cubeDetails?: Record<string, MockCubeDetails>
  /** GetMultiCubeConfiguration mit HTTP 500 fehlschlagen lassen. */
  failMultiCubeConfig?: boolean
  /** Schreiboperationen (Edit / Set) mit SOAP Fault fehlschlagen lassen. */
  failWrites?: boolean
}

// ── Hauptfunktion ─────────────────────────────────────────────────────────────

/**
 * Registriert Playwright-Route-Interceptors für alle SOAP-Endpunkte.
 *
 * Muss VOR der Navigation zur App aufgerufen werden.
 *
 * URL-Schema (SOAP_BASE_URL = https://mock-soap.test/InfoneaCubeServer/adminservice.asmx):
 *   GET /GetMultiCubeConfiguration  →  httpPost('GetMultiCubeConfiguration')
 *   GET {Cube}/adminservice.asmx/GetCubeConfiguration  →  httpPostForCube(name, 'GetCubeConfiguration')
 *   POST adminservice.asmx (leer)   →  soapPost(...)  [EditMultiCubeConfiguration]
 *   POST {Cube}/adminservice.asmx   →  soapPostForCube(...)  [SetCubeConfiguration]
 */
export async function setupSoapMocks(page: Page, opts: SoapMockOptions = {}): Promise<void> {
  const {
    cubes               = DEFAULT_CUBES,
    cubeDetails         = DEFAULT_DETAILS,
    failMultiCubeConfig = false,
    failWrites          = false,
  } = opts

  // ── 1. GetMultiCubeConfiguration ──────────────────────────────────────────
  await page.route('**/adminservice.asmx/GetMultiCubeConfiguration', route => {
    if (failMultiCubeConfig) {
      return route.fulfill({ status: 500, body: 'Internal Server Error' })
    }
    return route.fulfill({
      status:      200,
      contentType: 'text/xml; charset=utf-8',
      body:        multiCubeConfigXml(cubes),
    })
  })

  // ── 2. GetCubeConfiguration (cube-spezifisch) ─────────────────────────────
  // URL: …/{CubeName}/adminservice.asmx/GetCubeConfiguration
  await page.route('**/adminservice.asmx/GetCubeConfiguration', route => {
    // Cube-Name aus URL extrahieren
    const url   = route.request().url()
    const match = url.match(/\/([^/]+)\/adminservice\.asmx\/GetCubeConfiguration/i)
    const name  = match ? decodeURIComponent(match[1]) : 'Unknown'
    const det   = cubeDetails[name] ?? {}

    return route.fulfill({
      status:      200,
      contentType: 'text/xml; charset=utf-8',
      body:        cubeConfigXml(name, det),
    })
  })

  // ── 3. SOAP-Schreiboperationen ────────────────────────────────────────────
  // URL endet auf adminservice.asmx (kein Method-Suffix)
  // Matched: …/adminservice.asmx  UND  …/{Cube}/adminservice.asmx
  await page.route(/\/adminservice\.asmx$/, route => {
    return route.fulfill({
      status:      200,
      contentType: 'text/xml; charset=utf-8',
      body:        failWrites ? SOAP_FAULT : SOAP_SUCCESS,
    })
  })
}
