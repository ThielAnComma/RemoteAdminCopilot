import { httpPost, httpPostForCube, soapPost, soapPostForCube } from './soapClient'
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
 * Die HTTP-POST-Antwort des ASMX-Service ist gewrappt:
 *   <GetCubeConfigurationResponse>
 *     <GetCubeConfigurationResult>
 *       <CubeConfiguration xmlns="http://www.comma-soft.com/CubeServer/Types">
 *         <Name>...</Name>
 *         <DisplayName>...</DisplayName>
 *         <Description>...</Description>
 *       </CubeConfiguration>
 *     </GetCubeConfigurationResult>
 *   </GetCubeConfigurationResponse>
 *
 * Deshalb suchen wir das <CubeConfiguration>-Element tiefer im Dokument.
 */
export async function getCubeConfiguration(cubeName: string): Promise<CubeDetails> {
  const doc = await httpPostForCube(cubeName, 'GetCubeConfiguration')

  // Finde das CubeConfiguration-Element unabhängig von Namespace und Verschachtelung
  const allElements  = Array.from(doc.getElementsByTagName('*'))
  const configEl     = allElements.find(el => el.localName === 'CubeConfiguration') ?? null

  if (!configEl) return { displayName: null, description: null }

  const child = (localName: string): string | null => {
    const el = Array.from(configEl.children).find(e => e.localName === localName)
    const v  = el?.textContent?.trim()
    return v || null
  }

  return {
    displayName: child('DisplayName'),
    description: child('Description'),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Schreiben
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Aktualisiert Anzeigename und Beschreibung eines Datenraums via SetCubeConfiguration.
 *
 * SetCubeConfiguration erwartet ein vollständiges CubeConfiguration-Objekt.
 * Felder die nicht übergeben werden bleiben auf dem Server unverändert – wir
 * senden daher nur Name + DisplayName + Description.
 *
 * SOAP-Body:
 *   <SetCubeConfiguration xmlns="http://www.comma-soft.com/CubeServer/Mapper">
 *     <newConfiguration>
 *       <Name   xmlns="http://www.comma-soft.com/CubeServer/Types">...</Name>
 *       <DisplayName xmlns="...">...</DisplayName>
 *       <Description xmlns="...">...</Description>
 *     </newConfiguration>
 *   </SetCubeConfiguration>
 */
export async function setCubeConfiguration(
  cubeName: string,
  displayName: string | null,
  description: string | null,
): Promise<void> {
  const ns   = 'http://www.comma-soft.com/CubeServer/Types'
  const esc  = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  const tag  = (name: string, value: string | null) =>
    value != null ? `<${name} xmlns="${ns}">${esc(value)}</${name}>` : ''

  const body = `
    <SetCubeConfiguration xmlns="http://www.comma-soft.com/CubeServer/Mapper">
      <newConfiguration>
        <Name xmlns="${ns}">${esc(cubeName)}</Name>
        ${tag('DisplayName', displayName)}
        ${tag('Description', description)}
      </newConfiguration>
    </SetCubeConfiguration>`

  await soapPostForCube(cubeName, 'SetCubeConfiguration', body)
}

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
