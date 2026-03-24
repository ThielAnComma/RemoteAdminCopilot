import { httpPost, soapPost } from './soapClient'
import { parseMultiCubeConfig } from '@/parser/multiCubeParser'
import { buildEditBody } from './xmlBuilder'
import type { MultiCubeConfig } from '@/models'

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
