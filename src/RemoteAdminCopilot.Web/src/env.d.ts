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
  /**
   * Standard-Verzeichnis für neue Datenräume auf dem Server.
   * Wenn leer oder nicht gesetzt, wird 'C:\Windows\Temp' als Fallback verwendet.
   * In .env.local setzen: VITE_DEFAULT_CUBE_DIRECTORY=D:\CubeData
   */
  readonly VITE_DEFAULT_CUBE_DIRECTORY: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
