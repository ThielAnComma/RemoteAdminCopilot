# RemoteAdminCopilot – Projektplan

## Ausgangslage

Ziel ist eine Web-Anwendung, die über einen bestehenden SOAP-Webservice (`AdminService`) Entitäten wie **Datenräume** (Cubes) und **Verbindungen** (Associations) anzeigen sowie anlegen und editieren kann.

- **Webservice:** `https://nbthielan04.comma-soft.net/infoneacubeserver/adminservice.asmx`
- **Hostname:** `nbthielan04.comma-soft.net` ist der Alias für `localhost` (SSL-Zertifikat auf diesen Namen ausgestellt)
- **Authentifizierung:** Windows Authentication (NTLM/Kerberos)
- **Hosting:** IIS auf dem lokalen Server

---

## Architektur: Kein BFF notwendig

Da Vue-App und ASMX-Service im **selben IIS** unter derselben Origin laufen, entfällt ein Backend-for-Frontend vollständig.

```
┌─────────────────────────────────────────────────────────────┐
│           IIS – nbthielan04.comma-soft.net                  │
│                                                             │
│  /remoteadmin/              /infoneacubeserver/             │
│  ┌──────────────────┐       ┌────────────────────────────┐  │
│  │  Vue 3 App       │ SOAP  │  AdminService (ASMX)       │  │
│  │  (statische      │──────►│  adminservice.asmx         │  │
│  │   Dateien)       │       │                            │  │
│  └──────────────────┘       └────────────────────────────┘  │
│                                                             │
│  Gleiche Origin → kein CORS                                 │
│  withCredentials: true → Windows Auth (NTLM) automatisch   │
└─────────────────────────────────────────────────────────────┘
```

### Kommunikation mit dem Webservice

| Aktion | Protokoll | Details |
|---|---|---|
| Konfiguration lesen | HTTP POST (formular-kodiert) | `POST /adminservice.asmx/GetMultiCubeConfiguration` (kein Body) |
| Konfiguration schreiben | SOAP 1.1 | `POST /adminservice.asmx` mit SOAP-Envelope + `EditMultiCubeConfiguration` |

---

## Tech-Stack

| Schicht | Technologie |
|---|---|
| Frontend Framework | Vue 3 (Composition API) + TypeScript |
| Build Tool | Vite |
| UI-Bibliothek | Vuetify 3 |
| State Management | Pinia |
| HTTP-Client | Axios (`withCredentials: true`) |
| XML-Parsing | Browser-native `DOMParser` |
| XML-Serialisierung | Manueller XML-Builder (TypeScript) |

---

## Datenmodell

### Datenräume = `CubeDefinition`

```typescript
interface CubeDefinition {
  name: string;           // @XmlAttribute("name") – eindeutiger Schlüssel
  scope: DefinitionScope; // @XmlAttribute("scope") – z.B. "System"
  owner: string;          // @XmlAttribute("owner")
  nonListable: boolean;   // @XmlAttribute("non-listable")
  userData: MultiCubeProperty[];
}
```

### Verbindungen = 3 Typen von `AssociationDefinition`

Alle teilen eine gemeinsame Basis:

```typescript
interface AssociationDefinitionBase {
  identifier: string;           // Guid, @XmlAttribute("id")
  masterCubeName: string;       // Name des Cube auf der 1-Seite
  detailCubeName: string;       // Name des Cube auf der N-Seite
  scope: DefinitionScope;
  owner: string;
  masterRoleIdentifier: string;
  detailsRoleIdentifier: string;
  masterRoleHiddenToEndUser: boolean;
  detailsRoleHiddenToEndUser: boolean;
  lastModifiedBy: string;
  lastModifiedUtc: string | null;
  userData: MultiCubeProperty[];
}
```

#### `RegularPhysicalAssociationDefinition` (XML-Typ: `PhysicalAssociation`)

Echte Datenbankverbindung über Schlüsselspalten:

```typescript
interface RegularPhysicalAssociation extends AssociationDefinitionBase {
  type: 'PhysicalAssociation';
  masterKeyColumn: string;
  detailKeyColumn: string;
  primaryKeyModes: KeyModes;
  secondaryKeyModes: KeyModes;
  importBlockSize: number | null;
  operationState: OperationState; // Available | ...
  hideFromSetCompound: boolean;
}
```

#### `CustomPhysicalAssociationDefinition` (XML-Typ: `CustomAssociation`)

Verbindung über benutzerdefinierten .NET-Importer:

```typescript
interface CustomPhysicalAssociation extends AssociationDefinitionBase {
  type: 'CustomAssociation';
  importerTypeName: string;       // Vollständig qualifizierter .NET-Typ
  configurationFilePath: string;
  hasAtMostOneMaster: boolean;
  hasAtMostOneDetail: boolean;
  operationState: OperationState;
  hideFromSetCompound: boolean;
}
```

#### `VirtualAssociationDefinition` (XML-Typ: `VirtualAssociation`)

Verkettung/Komposition aus anderen Verbindungen:

```typescript
interface VirtualAssociation extends AssociationDefinitionBase {
  type: 'VirtualAssociation';
  references: AssociationReference[]; // geordnete Liste
}

interface AssociationReference {
  associationIdentifier: string; // Guid
  connectMasterToPrevious: boolean;
}
```

### SOAP-Schreiboperationen (`McsEditOperation`)

| Operation | Zweck |
|---|---|
| `McsAddCube` | Neuen Datenraum hinzufügen |
| `McsRemoveCube` | Datenraum entfernen (inkl. abhängige Verbindungen) |
| `McsAddAssociations` | Neue Verbindung hinzufügen (Physical oder Virtual) |
| `McsRemoveAssociation` | Verbindung entfernen |
| `McsRemovePhysicalAssociation` | Physikalische Verbindung + alle Abhängigkeiten entfernen |
| `McsUpdateAssociationMetaData` | Anzeigenamen und Beschreibungen aktualisieren |
| `McsUpdateAssociationKeys` | Schlüsselspalten und Cube-Namen aktualisieren |
| `McsUpdateCardinality` | Kardinalitäten (unique/non-unique) aktualisieren |
| `McsUpdateOperationState` | Verbindungsstatus ändern (Available/...) |
| `McsUpdateAssociationUserData` | UserData-Felder aktualisieren |
| `McsAddApplication` | Lösung/Anwendung hinzufügen |
| `McsRemoveApplication` | Lösung/Anwendung entfernen |

---

## Projektstruktur

```
RemoteAdminCopilot/
├── PLAN.md                              ← dieser Plan
└── src/
    └── RemoteAdminCopilot.Web/          ← Vue 3 + Vuetify 3 (Vite)
        ├── index.html
        ├── vite.config.ts
        ├── tsconfig.json
        ├── package.json
        └── src/
            ├── main.ts                  ← Vue-App-Einstiegspunkt
            ├── App.vue
            ├── api/
            │   ├── soapClient.ts        ← Axios-Basis: SOAP-Envelope, withCredentials
            │   ├── multiCubeApi.ts      ← getMultiCubeConfig(), editMultiCubeConfig()
            │   └── xmlBuilder.ts        ← McsEditOperation-XML serialisieren
            ├── models/
            │   ├── CubeDefinition.ts
            │   ├── AssociationTypes.ts  ← Union-Typ + Diskriminator
            │   └── MultiCubeConfig.ts   ← Root-Modell (Cubes + Associations + Solutions)
            ├── parser/
            │   └── multiCubeParser.ts   ← DOMParser: XML → TypeScript-Modelle
            ├── stores/
            │   └── multiCubeStore.ts    ← Pinia Store (state + actions)
            ├── router/
            │   └── index.ts
            ├── views/
            │   ├── DataSpacesView.vue   ← Liste + Anlegen/Löschen von Cubes
            │   └── ConnectionsView.vue  ← Liste + Filtern/Anlegen von Associations
            └── components/
                ├── DataSpaceCard.vue
                ├── DataSpaceDialog.vue  ← Anlegen/Bearbeiten-Dialog
                ├── AssociationCard.vue
                ├── AssociationBadge.vue ← Typ-Badge (Physical / Custom / Virtual)
                └── AssociationDialog.vue
```

---

## Entwicklungs-Workflow

Da `nbthielan04.comma-soft.net` = `localhost` ist das SSL-Zertifikat lokal gültig. Der einfachste Workflow:

```
vite build --watch
```

Vite baut bei jeder Änderung das `dist/`-Verzeichnis neu (~100–300 ms). Ein IIS Virtual Directory zeigt direkt auf `dist/`. Der Browser lädt über `https://nbthielan04.comma-soft.net/remoteadmin/` – gleiche Origin wie der ASMX-Service, kein CORS, Windows Auth automatisch aktiv.

Alternativ kann ein PowerShell-Skript `dist/` per `Robocopy` in ein separates IIS-Verzeichnis deployen.

---

## Umsetzungsschritte

### Phase 1 – Projektgerüst
- [x] Vue 3 + Vite + Vuetify 3 + Pinia + Axios via `npm create vue` / `npm create vuetify` anlegen
- [x] `tsconfig.json`, `vite.config.ts` konfigurieren
- [x] IIS Virtual Directory einrichten
  - Kein eigenes Virtual Directory nötig – Vue-App als statischer Unterordner unter bestehendem `/InfoneaCubeServer/`
  - Build-Output: `D:\tfs\_Releases\Cube\R49\HF Dev\runtime\virtual directory\remoteadmin\`
  - Erreichbar unter: `https://nbthielan04.comma-soft.net/InfoneaCubeServer/remoteadmin/`
- [x] Windows Auth im IIS für das Virtual Directory aktivieren

### Phase 2 – Datenzugriff
- [x] `soapClient.ts` implementieren (Axios, `withCredentials: true`, SOAP 1.1 Envelope)
- [x] `multiCubeApi.ts`: `getMultiCubeConfig()` via HTTP POST
- [x] `multiCubeParser.ts`: XML-Antwort → TypeScript-Modelle (DOMParser, alle 3 Verbindungstypen)
- [x] `multiCubeStore.ts`: Pinia Store mit `load()`, `addCube()`, `removeCube()`, `addAssociation()` etc.

### Phase 3 – Schreib-Operationen
- [x] `xmlBuilder.ts`: `McsEditOperation`-Subtypen → XML-Strings
- [x] `multiCubeApi.ts`: `editMultiCubeConfig(operations[])` via SOAP 1.1

### Phase 4 – UI: Datenräume
- [x] `DataSpacesView.vue`: Vuetify `v-data-table` mit allen Cubes
- [x] `DataSpaceDialog.vue`: Anlegen / Bearbeiten (Name, Scope, Owner)
- [x] Löschen mit Bestätigungs-Dialog (`ConfirmDialog.vue`)

### Phase 5 – UI: Verbindungen
- [ ] `ConnectionsView.vue`: Tabelle mit allen Associations, Filter nach Typ
- [ ] `AssociationBadge.vue`: Farbiger Badge (Physical / Custom / Virtual)
- [ ] `AssociationDialog.vue`: Typ-abhängiges Formular (unterschiedliche Felder je Typ)

### Phase 6 – Feinschliff
- [ ] Fehlerbehandlung (SOAP-Faults, HTTP-Fehler, Windows-Auth-Fehler 401)
- [ ] Ladeanimationen (`v-skeleton-loader`)
- [ ] Responsives Layout
- [ ] Vite Build-Optimierung für IIS-Deployment

---

## Offene Punkte / Noch zu klären

- [ ] Genaue XML-Struktur der `GetMultiCubeConfiguration`-Antwort (Namespaces, Wurzelelement) – am besten per Browser-Direktaufruf ermitteln
- [ ] IIS-Pfad für das Virtual Directory der Vue-App
- [ ] Soll `vite build --watch` direkt in das IIS-Verzeichnis schreiben oder per Robocopy deployed werden?
