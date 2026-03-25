// ─────────────────────────────────────────────────────────────────────────────
// Basis-Typen
// ─────────────────────────────────────────────────────────────────────────────

export type DefinitionScope = 'System' | 'Private' | 'Shared'

export type OperationState = 'Available' | 'Disabled' | 'Invalid'

/**
 * Bitmasken-Flags für physikalische Verbindungsschlüssel.
 * Entspricht dem C#-Enum KeyModes.
 */
export const KeyModes = {
  None:                    0,
  NonUnique:               1,
  MakeUnique:              2,
  IgnoreForUnknownPartner: 4,
} as const
export type KeyModes = number

export interface MultiCubeProperty {
  name: string
  valueAsString: string | null
}

// ─────────────────────────────────────────────────────────────────────────────
// Datenräume
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Detail-Informationen zu einem einzelnen Datenraum.
 * Werden per separatem GetCubeConfiguration-Request pro Cube abgerufen.
 */
export interface CubeDetails {
  displayName: string | null
  description: string | null
}

/** Entspricht C# CubeDefinition – XML: <Cube name="..." scope="..." ...> */
export interface CubeDefinition {
  /** Eindeutiger Name – @XmlAttribute("name") */
  name: string
  /** @XmlAttribute("scope") */
  scope: DefinitionScope
  /** @XmlAttribute("owner") */
  owner: string | null
  /** @XmlAttribute("non-listable") */
  nonListable: boolean
  /**
   * Pfad zum Datenraumverzeichnis auf dem Server – @XmlAttribute("directory").
   * Pflichtfeld beim Anlegen (McsAddCube); wird vom Server in GetMultiCubeConfiguration
   * zurückgeliefert, falls konfiguriert.
   */
  directory: string | null
  userData: MultiCubeProperty[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Verbindungen (Associations)
// ─────────────────────────────────────────────────────────────────────────────

/** Gemeinsame Basis aller Association-Typen */
export interface AssociationBase {
  /** Guid – @XmlAttribute("id") */
  identifier: string
  scope: DefinitionScope
  owner: string | null
  lastModifiedBy: string | null
  lastModifiedUtc: string | null
  masterRoleIdentifier: string | null
  detailsRoleIdentifier: string | null
  masterRoleHiddenToEndUser: boolean
  detailsRoleHiddenToEndUser: boolean
  userData: MultiCubeProperty[]
}

/**
 * Physikalische Verbindung über Schlüsselspalten.
 * XML-Element: <PhysicalAssociation>
 */
export interface RegularPhysicalAssociation extends AssociationBase {
  type: 'PhysicalAssociation'
  /** @XmlAttribute("master") */
  masterCubeName: string
  /** @XmlAttribute("detail") */
  detailCubeName: string
  /** @XmlAttribute("state") */
  operationState: OperationState
  hideFromSetCompound: boolean
  masterKeyColumn: string | null
  detailKeyColumn: string | null
  primaryKeyModes: KeyModes
  secondaryKeyModes: KeyModes
  importBlockSize: number | null
}

/**
 * Verbindung über benutzerdefinierten .NET-Importer.
 * XML-Element: <CustomAssociation>
 */
export interface CustomPhysicalAssociation extends AssociationBase {
  type: 'CustomAssociation'
  masterCubeName: string
  detailCubeName: string
  operationState: OperationState
  hideFromSetCompound: boolean
  importerTypeName: string | null
  configurationFilePath: string | null
  hasAtMostOneMaster: boolean
  hasAtMostOneDetail: boolean
}

/** Referenz auf eine andere Verbindung innerhalb einer VirtualAssociation */
export interface AssociationReference {
  associationIdentifier: string
  connectMasterToPrevious: boolean
}

/**
 * Virtuelle Verbindung – Verkettung aus anderen Verbindungen.
 * XML-Element: <VirtualAssociation>
 */
export interface VirtualAssociation extends AssociationBase {
  type: 'VirtualAssociation'
  /** Abgeleitet aus den Referenzen (nach Validierung durch den Server) */
  masterCubeName: string | null
  detailCubeName: string | null
  references: AssociationReference[]
}

/** Diskriminierter Union-Typ aller Verbindungstypen */
export type AssociationDefinition =
  | RegularPhysicalAssociation
  | CustomPhysicalAssociation
  | VirtualAssociation

// ─────────────────────────────────────────────────────────────────────────────
// Lösungen / Solutions
// ─────────────────────────────────────────────────────────────────────────────

/** Entspricht C# SolutionDefinition – XML: <Solution id="..."> */
export interface SolutionDefinition {
  /** @XmlAttribute("id") */
  name: string
  cubes: string[]
  associations: string[]
  lastModifiedBy: string | null
  lastModifiedUtc: string | null
  processRemotely: boolean
  isTriggerDeactivated: boolean
  userData: MultiCubeProperty[]
}

// ─────────────────────────────────────────────────────────────────────────────
// Root-Konfiguration
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Entspricht C# MultiCubeSettings – XML-Root: <MultiCube>
 * Namespace: http://www.comma-soft.com/CubeServer/MultiCubeConfiguration
 */
export interface MultiCubeConfig {
  version: number
  cubes: CubeDefinition[]
  physicalAssociations: RegularPhysicalAssociation[]
  customAssociations: CustomPhysicalAssociation[]
  virtualAssociations: VirtualAssociation[]
  solutions: SolutionDefinition[]
  userData: MultiCubeProperty[]
}

/** Alle Verbindungen als flache Liste (alle Typen zusammen) */
export function allAssociations(config: MultiCubeConfig): AssociationDefinition[] {
  return [
    ...config.physicalAssociations,
    ...config.customAssociations,
    ...config.virtualAssociations,
  ]
}
