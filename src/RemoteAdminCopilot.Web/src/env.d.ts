/// <reference types="vite/client" />

/**
 * Typdefinitionen für alle VITE_*-Umgebungsvariablen.
 * Vite ersetzt diese zur Build-Zeit statisch.
 */
interface ImportMetaEnv {
  /** Basis-URL der Vue-App im IIS, z.B. "/remoteadmin/" */
  readonly VITE_APP_BASE: string
  /** Vollständige URL des AdminService-Endpunkts */
  readonly VITE_SOAP_BASE_URL: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
