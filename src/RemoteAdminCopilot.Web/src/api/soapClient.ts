import axios, { type AxiosResponse } from 'axios'

/**
 * Basis-URL des AdminService aus der Umgebungsvariable.
 * Wird zur Build-Zeit von Vite statisch eingesetzt.
 */
const SOAP_BASE_URL = import.meta.env.VITE_SOAP_BASE_URL as string

// FIX-07 / NEW-06: Startup-Check – verhindert kryptische Fehler bei fehlender/platzhalterhafter Konfiguration
if (!SOAP_BASE_URL || SOAP_BASE_URL.includes('<') || SOAP_BASE_URL.includes('>')) {
  throw new Error('[soapClient] VITE_SOAP_BASE_URL ist nicht konfiguriert. Bitte .env.local prüfen.')
}

// SEC-04: HTTPS-Warnung (Intranet: NTLM-Credentials über HTTP wären ein Sicherheitsrisiko)
if (!SOAP_BASE_URL.startsWith('https://')) {
  console.warn('[soapClient] VITE_SOAP_BASE_URL verwendet kein HTTPS – Credentials werden unverschlüsselt übertragen!')
}

const SOAP_NAMESPACE = 'http://www.comma-soft.com/CubeServer/Mapper'

/**
 * Axios-Instanz für alle Calls zum AdminService.
 *
 * withCredentials: true  → Browser sendet automatisch NTLM/Kerberos-Credentials
 *                           (gleiche Origin im IIS → kein CORS-Problem)
 */
const axiosInstance = axios.create({
  baseURL: SOAP_BASE_URL,
  withCredentials: true,
})

/**
 * FIX-06: Separate Axios-Instanz für cube-spezifische Calls (ohne feste baseURL).
 * Verwendet withCredentials wie axiosInstance, ist aber nicht an SOAP_BASE_URL gebunden.
 * Spatere Interceptor-Erweiterungen gelten damit auch für Cube-Calls.
 */
const cubeAxiosInstance = axios.create({
  withCredentials: true,
})

// ─────────────────────────────────────────────────────────────────────────────
// HTTP POST (parameterlose Methoden, kein SOAP-Envelope nötig)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Ruft eine parameterlose ASMX-Methode über den HTTP-POST-Endpunkt auf.
 * Antwort: XML-Dokument (DOMParser).
 */
export async function httpPost(methodName: string): Promise<Document> {
  const response: AxiosResponse<string> = await axiosInstance.post(
    `/${methodName}`,
    '',
    {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      responseType: 'text',
    },
  )
  return parseXml(response.data)
}

// ─────────────────────────────────────────────────────────────────────────────
// SOAP 1.1 (für Methoden mit komplexen Parametern)
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Baut einen SOAP 1.1 Envelope und sendet ihn an den ASMX-Endpunkt.
 *
 * @param action  – SOAPAction-Header-Wert (Methodenname)
 * @param bodyXml – Inhalt des <soap:Body> als XML-String
 * @returns geparster XML-Response
 */
export async function soapPost(action: string, bodyXml: string): Promise<Document> {
  const envelope = buildEnvelope(bodyXml)

  const response: AxiosResponse<string> = await axiosInstance.post('', envelope, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `"${SOAP_NAMESPACE}/${action}"`,
    },
    responseType: 'text',
  })

  const doc = parseXml(response.data)
  checkSoapFault(doc)
  return doc
}

/**
 * Ruft eine parameterlose ASMX-Methode für einen spezifischen Cube auf.
 * Die URL wird aus SOAP_BASE_URL abgeleitet, indem 'adminservice.asmx' durch
 * '{cubeName}/adminservice.asmx' ersetzt wird.
 */
export async function httpPostForCube(cubeName: string, methodName: string): Promise<Document> {
  const cubeBase = SOAP_BASE_URL.replace(
    /adminservice\.asmx$/i,
    `${encodeURIComponent(cubeName)}/adminservice.asmx`,
  )
  const response: AxiosResponse<string> = await cubeAxiosInstance.post(
    `${cubeBase}/${methodName}`,
    '',
    {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      responseType: 'text',
    },
  )
  return parseXml(response.data)
}

/**
 * Sendet einen SOAP 1.1 Request an die cube-spezifische adminservice.asmx-URL.
 */
export async function soapPostForCube(cubeName: string, action: string, bodyXml: string): Promise<Document> {
  const cubeBase = SOAP_BASE_URL.replace(
    /adminservice\.asmx$/i,
    `${encodeURIComponent(cubeName)}/adminservice.asmx`,
  )
  const envelope = buildEnvelope(bodyXml)
  const response: AxiosResponse<string> = await cubeAxiosInstance.post(cubeBase, envelope, {
    headers: {
      'Content-Type': 'text/xml; charset=utf-8',
      SOAPAction: `"${SOAP_NAMESPACE}/${action}"`,
    },
    responseType: 'text',
  })
  const doc = parseXml(response.data)
  checkSoapFault(doc)
  return doc
}

// ─────────────────────────────────────────────────────────────────────────────
// Hilfsfunktionen
// ─────────────────────────────────────────────────────────────────────────────

function buildEnvelope(bodyXml: string): string {
  return `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope
  xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
  xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
  xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    ${bodyXml}
  </soap:Body>
</soap:Envelope>`
}

function parseXml(text: string): Document {
  const doc = new DOMParser().parseFromString(text, 'text/xml')
  // Parserfehler werden als XML-Dokument mit <parsererror>-Element geliefert
  const parseError = doc.querySelector('parsererror')
  if (parseError) {
    throw new Error(`XML-Parsefehler: ${parseError.textContent}`)
  }
  return doc
}

/** Prüft ob der SOAP-Response einen Fault enthält und wirft ggf. einen Fehler. */
function checkSoapFault(doc: Document): void {
  const fault = doc.querySelector('Fault')
  if (!fault) return
  const faultString = fault.querySelector('faultstring')?.textContent ?? 'Unbekannter SOAP-Fault'
  throw new Error(`SOAP-Fault: ${faultString}`)
}
