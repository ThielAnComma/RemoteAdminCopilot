import type {
  MultiCubeConfig,
  CubeDefinition,
  RegularPhysicalAssociation,
  CustomPhysicalAssociation,
  VirtualAssociation,
  AssociationReference,
  SolutionDefinition,
  MultiCubeProperty,
  DefinitionScope,
  OperationState,
} from '@/models'

/**
 * Namespace der MultiCubeConfiguration-XML-Dokumente.
 * Entspricht MultiCubeSettings._XmlNamespace in C#.
 */
const MCS_NS = 'http://www.comma-soft.com/CubeServer/MultiCubeConfiguration'

// ─────────────────────────────────────────────────────────────────────────────
// Öffentliche Einstiegspunkte
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Parst das XML-Dokument der GetMultiCubeConfiguration-Antwort.
 *
 * Unterstützt zwei Formate:
 *  1. Direkte Antwort (HTTP-POST): Root-Element ist <MultiCube>
 *  2. SOAP-Antwort: <MultiCube> liegt innerhalb von <GetMultiCubeConfigurationResult>
 */
export function parseMultiCubeConfig(doc: Document): MultiCubeConfig {
  // Root ermitteln – direktes XML oder aus SOAP-Envelope extrahieren
  let root = findElement(doc.documentElement, 'MultiCube')
  if (!root) {
    // Fallback: Root-Element selbst ist <MultiCube>
    root = doc.documentElement
  }
  if (!root || localName(root) !== 'MultiCube') {
    throw new Error(
      `Unerwartetes Root-Element: <${doc.documentElement.localName}>. Erwartet: <MultiCube>`,
    )
  }

  return {
    version:              parseInt(root.getAttribute('Version') ?? '0', 10),
    cubes:                parseCubes(root),
    physicalAssociations: parsePhysicalAssociations(root),
    customAssociations:   parseCustomAssociations(root),
    virtualAssociations:  parseVirtualAssociations(root),
    solutions:            parseSolutions(root),
    userData:             parseUserData(root),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Datenräume
// ─────────────────────────────────────────────────────────────────────────────

function parseCubes(root: Element): CubeDefinition[] {
  return selectChildren(root, 'Cube').map(el => ({
    name:        el.getAttribute('name') ?? '',
    scope:       (el.getAttribute('scope') ?? 'System') as DefinitionScope,
    owner:       el.getAttribute('owner'),
    nonListable: el.getAttribute('non-listable') === 'true',
    directory:   el.getAttribute('directory'),
    userData:    parseUserData(el),
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Physikalische Verbindungen
// ─────────────────────────────────────────────────────────────────────────────

function parsePhysicalAssociations(root: Element): RegularPhysicalAssociation[] {
  return selectChildren(root, 'PhysicalAssociation').map(el => ({
    type:                     'PhysicalAssociation' as const,
    ...parseAssociationBase(el),
    masterCubeName:           el.getAttribute('master') ?? '',
    detailCubeName:           el.getAttribute('detail') ?? '',
    operationState:           (el.getAttribute('state') ?? 'Available') as OperationState,
    hideFromSetCompound:      childText(el, 'HideFromSetCompound') === 'true',
    masterKeyColumn:          childText(el, 'MasterKeyColumn'),
    detailKeyColumn:          childText(el, 'DetailKeyColumn'),
    primaryKeyModes:          parseInt(childText(el, 'PrimaryKeyModes') ?? '4', 10),
    secondaryKeyModes:        parseInt(childText(el, 'SecondaryKeyModes') ?? '1', 10),
    importBlockSize:          parseOptionalInt(childText(el, 'ImportBlockSize')),
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Custom-Verbindungen
// ─────────────────────────────────────────────────────────────────────────────

function parseCustomAssociations(root: Element): CustomPhysicalAssociation[] {
  return selectChildren(root, 'CustomAssociation').map(el => ({
    type:                  'CustomAssociation' as const,
    ...parseAssociationBase(el),
    masterCubeName:        el.getAttribute('master') ?? '',
    detailCubeName:        el.getAttribute('detail') ?? '',
    operationState:        (el.getAttribute('state') ?? 'Available') as OperationState,
    hideFromSetCompound:   childText(el, 'HideFromSetCompound') === 'true',
    importerTypeName:      childText(el, 'ImporterTypeName'),
    configurationFilePath: childText(el, 'ConfigurationFilePath'),
    hasAtMostOneMaster:    childText(el, 'HasAtMostOneMaster') === 'true',
    hasAtMostOneDetail:    childText(el, 'HasAtMostOneDetail') === 'true',
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Virtuelle Verbindungen
// ─────────────────────────────────────────────────────────────────────────────

function parseVirtualAssociations(root: Element): VirtualAssociation[] {
  return selectChildren(root, 'VirtualAssociation').map(el => ({
    type:             'VirtualAssociation' as const,
    ...parseAssociationBase(el),
    masterCubeName:   null, // wird erst nach Validierung durch den Server gesetzt
    detailCubeName:   null,
    references:       parseReferences(el),
  }))
}

function parseReferences(el: Element): AssociationReference[] {
  return selectChildren(el, 'Association').map(ref => ({
    associationIdentifier:  childText(ref, 'AssociationIdentifier') ?? '',
    connectMasterToPrevious: childText(ref, 'ConnectMasterToPrevious') === 'true',
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Solutions
// ─────────────────────────────────────────────────────────────────────────────

function parseSolutions(root: Element): SolutionDefinition[] {
  return selectChildren(root, 'Solution').map(el => ({
    name:                  el.getAttribute('id') ?? '',
    cubes:                 selectChildren(el, 'Cube').map(c => c.textContent ?? ''),
    associations:          selectChildren(el, 'Association').map(a => a.textContent ?? ''),
    lastModifiedBy:        childText(el, 'LastModifiedBy'),
    lastModifiedUtc:       childText(el, 'LastModifiedUtc'),
    processRemotely:       childText(el, 'ProcessRemotely') === 'true',
    isTriggerDeactivated:  childText(el, 'IsTriggerDeactivated') === 'true',
    userData:              parseUserData(el),
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Gemeinsame Basis-Felder aller Association-Typen
// ─────────────────────────────────────────────────────────────────────────────

function parseAssociationBase(el: Element) {
  return {
    identifier:                 el.getAttribute('id') ?? '',
    scope:                      (el.getAttribute('scope') ?? 'System') as DefinitionScope,
    owner:                      el.getAttribute('owner'),
    lastModifiedBy:             el.getAttribute('lastModifiedBy'),
    lastModifiedUtc:            childText(el, 'LastModifiedUtc'),
    masterRoleIdentifier:       childText(el, 'MasterRoleIdentifier'),
    detailsRoleIdentifier:      childText(el, 'DetailsRoleIdentifier'),
    masterRoleHiddenToEndUser:  childText(el, 'MasterRoleHiddenToEndUser') === 'true',
    detailsRoleHiddenToEndUser: childText(el, 'DetailsRoleHiddenToEndUser') === 'true',
    userData:                   parseUserData(el),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// UserData
// ─────────────────────────────────────────────────────────────────────────────

function parseUserData(el: Element): MultiCubeProperty[] {
  return selectChildren(el, 'UserData').map(ud => ({
    name:          childText(ud, 'Name') ?? '',
    valueAsString: childText(ud, 'ValueAsString'),
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// DOM-Hilfsfunktionen (namespace-agnostisch)
// ─────────────────────────────────────────────────────────────────────────────

/** Gibt den lokalen Namen eines Elements zurück (ohne Namespace-Präfix). */
function localName(el: Element): string {
  return el.localName ?? el.nodeName.replace(/^.*:/, '')
}

/**
 * Sucht direkten Kind-Element(e) anhand des lokalen Namens.
 * Namespace-agnostisch: funktioniert unabhängig davon ob ein Namespace gesetzt ist.
 */
function selectChildren(parent: Element, name: string): Element[] {
  const result: Element[] = []
  for (const child of Array.from(parent.children)) {
    if (localName(child) === name) result.push(child)
  }
  return result
}

/** Sucht rekursiv ein Element anhand des lokalen Namens. */
function findElement(root: Element, name: string): Element | null {
  if (localName(root) === name) return root
  // Namespace-sensitiv versuchen
  const nsResult = root.getElementsByTagNameNS(MCS_NS, name)[0]
  if (nsResult) return nsResult
  // Namespace-agnostisch als Fallback
  const result = root.getElementsByTagName(name)[0]
  return result ?? null
}

/** Gibt den Text-Inhalt eines direkten Kind-Elements zurück, oder null. */
function childText(parent: Element, name: string): string | null {
  const children = selectChildren(parent, name)
  return children[0]?.textContent ?? null
}

function parseOptionalInt(text: string | null): number | null {
  if (text === null || text === '') return null
  const n = parseInt(text, 10)
  return isNaN(n) ? null : n
}
