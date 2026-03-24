/**
 * Mock-XML-Antworten für SOAP-Endpunkte des INFONEA® AdminService.
 *
 * Die Konstanten und Hilfsfunktionen werden von mock-routes.ts und
 * direkt in den Tests verwendet.
 */

// ── Namespaces ───────────────────────────────────────────────────────────────

export const MCS_NS   = 'http://www.comma-soft.com/CubeServer/MultiCubeConfiguration'
export const TYPES_NS = 'http://www.comma-soft.com/CubeServer/Types'
export const MAPPER_NS = 'http://www.comma-soft.com/CubeServer/Mapper'

// ── Datentypen ───────────────────────────────────────────────────────────────

export interface MockCube {
  name:        string
  scope?:      'System' | 'Private' | 'Shared'
  owner?:      string | null
  nonListable?: boolean
}

export interface MockCubeDetails {
  displayName?: string | null
  description?: string | null
}

// ── Standard-Testdaten ───────────────────────────────────────────────────────

/** Zwei Beispiel-Cubes für die meisten Tests. */
export const DEFAULT_CUBES: MockCube[] = [
  { name: 'SalesCube', scope: 'System',  owner: 'admin', nonListable: false },
  { name: 'HRCube',    scope: 'Private', owner: '',      nonListable: true  },
]

/** Cube-Details (Anzeigename / Beschreibung) für die Standard-Cubes. */
export const DEFAULT_DETAILS: Record<string, MockCubeDetails> = {
  SalesCube: { displayName: 'Vertrieb',  description: 'Verkaufsdaten und Umsatzberichte' },
  HRCube:    { displayName: null,         description: null },
}

// ── XML-Builder ──────────────────────────────────────────────────────────────

/**
 * Erzeugt die XML-Antwort für GetMultiCubeConfiguration.
 * Root-Element ist <MultiCube> im MCS-Namespace.
 */
export function multiCubeConfigXml(cubes: MockCube[]): string {
  const cubeEls = cubes
    .map(
      c =>
        `  <Cube name="${c.name}" scope="${c.scope ?? 'System'}" ` +
        `owner="${c.owner ?? ''}" non-listable="${c.nonListable ? 'true' : 'false'}" />`,
    )
    .join('\n')

  return `<?xml version="1.0" encoding="utf-8"?>
<MultiCube xmlns="${MCS_NS}" Version="1">
${cubeEls}
</MultiCube>`
}

/**
 * Erzeugt die XML-Antwort für GetCubeConfiguration.
 * Das <CubeConfiguration>-Element liegt innerhalb von <GetCubeConfigurationResult>.
 */
export function cubeConfigXml(name: string, details: MockCubeDetails = {}): string {
  const dn   = details.displayName  ? `<DisplayName>${details.displayName}</DisplayName>`   : '<DisplayName/>'
  const desc = details.description  ? `<Description>${details.description}</Description>`   : '<Description/>'

  return `<?xml version="1.0" encoding="utf-8"?>
<GetCubeConfigurationResponse>
  <GetCubeConfigurationResult>
    <CubeConfiguration xmlns="${TYPES_NS}">
      <Name>${name}</Name>
      ${dn}
      ${desc}
    </CubeConfiguration>
  </GetCubeConfigurationResult>
</GetCubeConfigurationResponse>`
}

/**
 * Generischer SOAP-Erfolg-Envelope (kein <Fault>-Element → kein Fehler).
 * Wird für EditMultiCubeConfiguration und SetCubeConfiguration verwendet.
 */
export const SOAP_SUCCESS = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <Response xmlns="${MAPPER_NS}" />
  </soap:Body>
</soap:Envelope>`

/**
 * SOAP-Fault-Antwort – löst in checkSoapFault() einen Fehler aus.
 * querySelector('Fault') findet <soap:Fault> in Chromium (namespace-agnostisch).
 */
export const SOAP_FAULT = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <soap:Fault>
      <faultcode>soap:Server</faultcode>
      <faultstring>Interner Serverfehler beim Schreibvorgang</faultstring>
    </soap:Fault>
  </soap:Body>
</soap:Envelope>`
