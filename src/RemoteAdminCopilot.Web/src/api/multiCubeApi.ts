import { httpPost, httpPostForCube, soapPost } from './soapClient'
import { parseMultiCubeConfig } from '@/parser/multiCubeParser'
import { buildEditBody } from './xmlBuilder'
import type { MultiCubeConfig, CubeDetails } from '@/models'

// ─────────────────────────────────────────────────────────────────────────────
// Lesen
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ruft die gesamte MultiCube-Konfiguration vom Server ab.
 *
 * Verwendet den einfachen HTTP-POST-Endpunkt (kein SOAP-Envelope nötig,
 * da GetMultiCubeConfiguration keine Parameter erwartet).
 */
export async function getMultiCubeConfig(): Promise<MultiCubeConfig> {
  const doc = await httpPost('GetMultiCubeConfiguration')
  return parseMultiCubeConfig(doc)
}

/**
 * Ruft Anzeigename und Beschreibung eines einzelnen Datenraums ab.
 *
 * Die CubeConfiguration-XML hat die Struktur:
 *   <CubeConfiguration xmlns="http://www.comma-soft.com/CubeServer/Types">
 *     <Name>...</Name>
 *     <DisplayName>...</DisplayName>
 *     <Description>...</Description>
 *     ...
 *   </CubeConfiguration>
 */
export async function getCubeConfiguration(cubeName: string): Promise<CubeDetails> {
  const doc  = await httpPostForCube(cubeName, 'GetCubeConfiguration')
  const root = doc.documentElement
  const text = (localName: string): string | null => {
    const el = Array.from(root.children).find(e => e.localName === localName)
    const v  = el?.textContent?.trim()
    return v || null
  }
  return {
    displayName: text('DisplayName'),
    description: text('Description'),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Schreiben
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Sendet eine oder mehrere Edit-Operationen an den Server.
 *
 * @param operations – Fertige XML-Strings der McsEditOperation-Subtypen,
 *                     erzeugt durch die Funktionen in xmlBuilder.ts
 *
 * Beispiel:
 * ```ts
 * await editMultiCubeConfig([
 *   buildMcsAddCube({ name: 'MeinCube', scope: 'System', owner: null, nonListable: false })
 * ])
 * ```
 */
export async function editMultiCubeConfig(operations: string[]): Promise<void> {
  if (operations.length === 0) return
  const body = buildEditBody(operations)
  await soapPost('EditMultiCubeConfiguration', body)
}
