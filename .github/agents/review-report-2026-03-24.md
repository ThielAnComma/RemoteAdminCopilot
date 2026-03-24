# 📋 Code-Review Bericht – RemoteAdminCopilot

**Datum:** 24.03.2026  
**Reviewer:** GitHub Copilot (Reviewer-Modus)  
**Bewertung:** ⭐⭐⭐⭐ – **Gut, mit konkreten Verbesserungspotenzialen**

---

## 1. Zusammenfassung der Änderungen

Der Workspace enthält eine vollständige Vue 3 + Vuetify 3 SPA zur Verwaltung von INFONEA® Cube Server Entitäten (Datenräume/Verbindungen) via SOAP-Webservice (NTLM/Windows Auth). Implementiert sind:

- **API-Schicht**: `soapClient.ts`, `multiCubeApi.ts`, `xmlBuilder.ts`
- **Pinia-Store**: `multiCubeStore.ts`
- **Views**: `DataSpacesView.vue` (vollständig), `ConnectionsView.vue` (Placeholder)
- **Komponenten**: `DataSpaceDialog.vue`, `ConfirmDialog.vue`
- **Styling**: Horizon-Design (Navy App-Bar, Anthrazit-Sidebar, Infonea-Blau)
- **Tests**: Store + xmlBuilder (Vitest)

---

## 2. Code-Qualität

| Bereich | Bewertung |
|---|---|
| Architektur & Struktur | ✅ Gut |
| Typsicherheit (TypeScript) | ✅ Gut |
| API / Datenfluss | ⚠️ Verbesserungswürdig |
| State Management | ⚠️ Verbesserungswürdig |
| Fehlerbehandlung | ⚠️ Verbesserungswürdig |
| Testabdeckung | ❌ Unvollständig |
| Sicherheit | ⚠️ Handlungsbedarf |

---

## 3. Verbesserungsvorschläge (nach Priorität)

### 🔴 Kritisch

#### [FIX-01] axios-Version veraltet – bekannte HIGH-Schwachstelle

`package.json` verwendet `"axios": "^1.8.4"`. Die installierte Version hat laut Snyk eine **HIGH-Severity-Lücke**. **CVE-2023-45857** (XSRF-TOKEN-Leakage) ist in neueren Versionen gefixt. Behoben ab **1.13.6**.

**Datei:** `src/RemoteAdminCopilot.Web/package.json`

```jsonc
// Ändern:
"axios": "^1.13.6"  // statt ^1.8.4
```

---

#### [FIX-02] `esc()`-Funktion doppelt vorhanden – mit unterschiedlicher Implementierung

In `xmlBuilder.ts` escapet `esc()` alle 5 XML-Sonderzeichen (`& < > " '`). In `multiCubeApi.ts` fehlen `"` und `'`. Bei Owner-/DisplayName-Feldern mit Anführungszeichen entstehen **fehlerhafte XML-Requests**.

**Dateien:**
- `src/RemoteAdminCopilot.Web/src/api/xmlBuilder.ts` – `esc()` exportieren
- `src/RemoteAdminCopilot.Web/src/api/multiCubeApi.ts` – lokale `esc()` entfernen, importieren

```typescript
// xmlBuilder.ts – exportieren:
export function esc(value: string): string { ... }

// multiCubeApi.ts – ersetzen:
import { esc } from './xmlBuilder'
// lokale esc()-Definition entfernen
```

---

#### [FIX-03] Direkte State-Mutation im View (Pinia-Verletzung)

In `DataSpacesView.vue` wird `store.error = null` direkt gesetzt. Pinia-State soll ausschließlich über Actions mutiert werden.

**Dateien:**
- `src/RemoteAdminCopilot.Web/src/stores/multiCubeStore.ts` – Action `clearError()` ergänzen und in `return` exposieren
- `src/RemoteAdminCopilot.Web/src/views/DataSpacesView.vue` – `clearError()` auf `store.clearError()` umstellen

```typescript
// multiCubeStore.ts – Action hinzufügen:
function clearError() { error.value = null }

// Im return-Objekt ergänzen:
return { ..., clearError }

// DataSpacesView.vue – ändern:
function clearError() { store.clearError() }
```

---

### 🟠 Hoch

#### [FIX-04] `reload()` ist ein irreführendes Alias für `load()`

Der Store exponiert sowohl `reload()` als auch `reloadConfig()`. `reload()` ruft nur `load()` auf, was `cubeDetails` überschreibt – genau das Problem, das `reloadConfig()` lösen sollte. `reload()` sollte entfernt oder durch `reloadConfig()` ersetzt werden.

**Datei:** `src/RemoteAdminCopilot.Web/src/stores/multiCubeStore.ts`

```typescript
// reload()-Funktion und ihren Export aus dem Store entfernen.
// Stattdessen reloadConfig() verwenden, wo reload() aufgerufen wird.
```

---

#### [FIX-05] Hardcodierte Farben in `App.vue` – Theme nicht konsistent genutzt

In `App.vue` sind `color="#051738"`, `color="#3c3c3e"` und `active-color="#1C9FDD"` direkt als Props gesetzt, obwohl diese Werte bereits als `horizonColors` in `vuetify.ts` definiert und exportiert sind.

**Dateien:**
- `src/RemoteAdminCopilot.Web/src/App.vue`

```typescript
// App.vue <script setup>:
import { horizonColors } from '@/plugins/vuetify'

// Template – ersetzen:
// color="#051738"     →  :color="horizonColors.headerBg"
// color="#3c3c3e"     →  :color="horizonColors.sidebarBg"
// active-color="#1C9FDD" →  :active-color="horizonColors.accent"
```

---

#### [FIX-06] `httpPostForCube` / `soapPostForCube` nutzen globale `axios`-Instanz

In `soapClient.ts` verwenden die `*ForCube`-Funktionen den globalen `axios`-Import statt der vorkonfigurierten `axiosInstance`. Das ist inkonsistent – bei späteren Interceptor-Erweiterungen werden diese Requests nicht erfasst.

**Datei:** `src/RemoteAdminCopilot.Web/src/api/soapClient.ts`

```typescript
// In httpPostForCube() und soapPostForCube():
// axios.post(...) → axiosInstance.post(...)
// baseURL muss dabei als vollständige URL übergeben werden (axiosInstance hat andere baseURL)
// Alternativ: zweite axios-Instanz ohne baseURL für cube-spezifische Calls
```

---

#### [FIX-07] Kein Startup-Check für `VITE_SOAP_BASE_URL`

Wenn die Umgebungsvariable nicht gesetzt ist, ist `SOAP_BASE_URL` ein leerer String. Alle SOAP-Calls schlagen dann mit kryptischen Fehlern fehl.

**Datei:** `src/RemoteAdminCopilot.Web/src/api/soapClient.ts`

```typescript
// Nach der Konstantendefinition ergänzen:
if (!SOAP_BASE_URL) {
  throw new Error(
    '[soapClient] VITE_SOAP_BASE_URL ist nicht konfiguriert. Bitte .env prüfen.'
  )
}
```

---

#### [FIX-08] `loadCubeDetails()` ohne Concurrency-Limit

Für jeden Cube wird sofort ein paralleler Request gefeuert (`Promise.allSettled`). Bei großen Installationen (>50 Cubes) entsteht ein Request-Sturm, der den Server und Browser belasten kann.

**Datei:** `src/RemoteAdminCopilot.Web/src/stores/multiCubeStore.ts`

```typescript
// Concurrency-Limit von z.B. 5 parallelen Requests implementieren:
async function loadCubeDetails(): Promise<void> {
  const names = config.value?.cubes.map(c => c.name) ?? []
  const CHUNK_SIZE = 5
  const map: Record<string, CubeDetails> = {}
  for (let i = 0; i < names.length; i += CHUNK_SIZE) {
    const chunk = names.slice(i, i + CHUNK_SIZE)
    const settled = await Promise.allSettled(
      chunk.map(async name => ({ name, details: await getCubeConfiguration(name) }))
    )
    for (const r of settled) {
      if (r.status === 'fulfilled') map[r.value.name] = r.value.details
      else console.warn('[multiCubeStore] getCubeConfiguration fehlgeschlagen:', r.reason)
    }
  }
  cubeDetails.value = map
}
```

---

### 🟡 Mittel

#### [FIX-09] Import-Reihenfolge in `DataSpaceDialog.vue` ungewöhnlich

`import { useMultiCubeStore }` steht mitten im `<script setup>`-Block, nach den `rules`-Definitionen. Alle Imports sollten am Dateianfang des `<script setup>`-Blocks stehen.

**Datei:** `src/RemoteAdminCopilot.Web/src/components/DataSpaceDialog.vue`

---

#### [FIX-10] `horizonColors`-Export wird nicht genutzt

`export { horizonColors }` in `vuetify.ts` ist deklariert, wird aber nirgendwo importiert (wegen FIX-05). Nach Behebung von FIX-05 wird dieser Export aktiv genutzt – bis dahin ist er toter Code.

**Datei:** `src/RemoteAdminCopilot.Web/src/plugins/vuetify.ts`

---

#### [FIX-11] Kein Ladezustand für `cubeDetails` in der Tabelle

Während `loadCubeDetails()` im Hintergrund läuft, zeigen Anzeigename und Beschreibung `—` ohne visuellen Hinweis, dass Daten noch geladen werden.

**Datei:** `src/RemoteAdminCopilot.Web/src/stores/multiCubeStore.ts` + `src/RemoteAdminCopilot.Web/src/views/DataSpacesView.vue`

```typescript
// Store: separaten Ladezustand ergänzen:
const loadingDetails = ref(false)
// Im return exposieren

// DataSpacesView.vue: in Spalten-Templates:
// <v-skeleton-loader v-if="store.loadingDetails" type="text" width="80" />
// <span v-else-if="item.displayName">{{ item.displayName }}</span>
// <span v-else class="text-medium-emphasis">—</span>
```

---

#### [FIX-12] `VITE_APP_BASE` in `.env` committed

Die `.env`-Datei mit dem konkreten Server-Hostnamen ist im Repository. Best practice: `.env` nur mit Platzhalter-Kommentaren, konkrete URLs nur in `.env.local` (nicht committed).

**Datei:** `src/RemoteAdminCopilot.Web/.env`

```dotenv
# .env – nur Platzhalter:
VITE_APP_BASE=/InfoneaCubeServer/remoteadmin/
VITE_SOAP_BASE_URL=https://<hostname>/InfoneaCubeServer/adminservice.asmx
```

---

### 🔵 Niedrig

#### [FIX-13] `build.outDir` fest verdrahtet

In `vite.config.ts` ist der Deployment-Pfad hardcodiert. Bei Übergabe an andere Entwickler muss der Pfad manuell angepasst werden.

**Datei:** `src/RemoteAdminCopilot.Web/vite.config.ts`

```typescript
// Besser per Umgebungsvariable:
outDir: env.VITE_BUILD_OUTDIR ?? 'dist',
```

---

#### [FIX-14] App-Bar-Logo nicht responsiv

`background-size: 640px 425px` ist fest. Auf schmalen Bildschirmen überlappt das Bild mit dem App-Titel.

**Datei:** `src/RemoteAdminCopilot.Web/src/App.vue` (`<style>`)

```css
/* Besser: */
background-size: auto 100%;  /* Höhe = 100% der App-Bar, Breite proportional */
```

---

## 4. Potenzielle Risiken

| ID | Risiko | Schwere |
|---|---|---|
| R-01 | Fehlende Escaping (`"`, `'`) in `setCubeConfiguration`-XML | 🔴 Datenverfälschung bei Sonderzeichen |
| R-02 | Race condition: Details-Fetch läuft noch, wenn Edit gestartet wird | 🟠 Inkonsistente Anzeige |
| R-03 | Kein Retry bei fehlgeschlagenen `getCubeConfiguration`-Requests | 🟡 Silent Failure, Spalten bleiben leer |
| R-04 | `SOAP_BASE_URL` leer bei Fehlkonfiguration → kryptische Fehler | 🟡 Betriebsrisiko |
| R-05 | OperationState / Scope werden nicht client-seitig validiert | 🟡 Server-Fehler ohne gezieltes Client-Feedback |

---

## 5. Sicherheitshinweise

### ⚠️ [SEC-01] axios 1.8.4 – veraltete Version mit bekannten Schwachstellen

- **CVE-2023-45857** (CVSS: Medium): XSRF-TOKEN wird unbeabsichtigt als HTTP-Header `X-XSRF-TOKEN` an alle Hosts gesendet.
- Snyk: Versionen **1.8.x bis 1.12.x haben HIGH-Vulnerability**, behoben ab **1.13.6**.
- → **Sofortiges Update auf `axios@^1.13.6`** (entspricht FIX-01)

### ⚠️ [SEC-02] Unvollständige XML-Sonderzeichen-Escaping → potenzielle XML-Injection

Felder wie `owner`, `displayName`, `description` in `setCubeConfiguration` escapen `"` und `'` nicht. Eingaben wie `O'Brien` oder Werte mit `"` erzeugen ungültiges XML. Zwar lehnt der Server fehlerhaftes XML ab, aber das Verhalten ist unspezifiziert und könnte in Edge-Cases exploitiert werden.  
→ **FIX-02 behebt dieses Problem.**

### ⚠️ [SEC-03] `console.error` / `console.warn` in Produktions-Code

In `DataSpaceDialog.vue` und `multiCubeStore.ts` werden interne Fehlermeldungen (Cube-Namen, Stack Traces, Server-Fehlertexte) in die Browser-Konsole geschrieben. Im Intranet tolerierbar, sollte aber in einem echten Produktions-Build via Build-Plugin unterdrückt werden.

```typescript
// vite.config.ts – für Production-Build:
esbuild: {
  drop: mode === 'production' ? ['console', 'debugger'] : [],
}
```

### ℹ️ [SEC-04] Kein HTTPS-Enforcement im Client

`VITE_SOAP_BASE_URL` wird nicht auf `https://` geprüft. In der aktuellen Konfiguration korrekt, aber eine explizite Validierung würde versehentliche HTTP-Konfigurationen verhindern.

```typescript
// soapClient.ts:
if (!SOAP_BASE_URL.startsWith('https://')) {
  console.warn('[soapClient] VITE_SOAP_BASE_URL verwendet kein HTTPS!')
}
```

---

## 6. Empfohlene Tests

| Test-ID | Bereich | Beschreibung | Typ |
|---|---|---|---|
| T-01 | `soapClient.ts` | `buildEnvelope()` erzeugt valides SOAP 1.1 XML | Unit |
| T-02 | `soapClient.ts` | `checkSoapFault()` wirft bei `<Fault>`-Element | Unit |
| T-03 | `soapClient.ts` | `parseXml()` wirft bei fehlerhaftem XML (`<parsererror>`) | Unit |
| T-04 | `multiCubeApi.ts` | `getCubeConfiguration()` mit verschiedenen XML-Antwortstrukturen (mit/ohne Namespace, leer) | Unit + Mock |
| T-05 | `multiCubeApi.ts` | `setCubeConfiguration()` mit Sonderzeichen (`"`, `'`, `&`, `<`, `>`) im SOAP-Body | Unit |
| T-06 | `xmlBuilder.ts` | `esc()` mit allen XML-Sonderzeichen | Unit |
| T-07 | `multiCubeStore.ts` | `updateCubeDetails()` bei Server-Fehler: lokaler State darf NICHT geändert werden | Unit |
| T-08 | `multiCubeStore.ts` | `loadCubeDetails()` bei gemischten Erfolg/Fehler-Antworten (teilweise fulfilled) | Unit |
| T-09 | `DataSpaceDialog.vue` | Formvalidierung: Leerzeichen im Namen, leere Pflichtfelder | Component (Vue Test Utils) |
| T-10 | `ConfirmDialog.vue` | `open()` / `confirm()` / `cancel()` via `defineExpose` | Component (Vue Test Utils) |
| T-11 | `multiCubeStore.ts` | Race-Condition: `loadCubeDetails` läuft, gleichzeitiger `runEdit` darf Details nicht überschreiben | Integration |

---

## 7. Offene TODOs (nicht Teil dieses Reviews)

- ❌ **`ConnectionsView.vue`** – noch Placeholder, Phase 5 nicht begonnen
- ❌ Keine Tests für `multiCubeParser.ts` (Parser-Schicht)
- ❌ Keine E2E-Tests (z.B. Playwright)
