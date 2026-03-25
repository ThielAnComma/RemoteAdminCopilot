import type { CubeDefinition, AssociationDefinition, DefinitionScope, OperationState } from '@/models'

const MCS_NS  = 'http://www.comma-soft.com/CubeServer/MultiCubeConfiguration'
const EDIT_NS = 'http://www.comma-soft.com/CubeServer/Mapper'

// ─────────────────────────────────────────────────────────────────────────────
// SOAP Body: EditMultiCubeConfiguration
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Baut den SOAP-Body für EditMultiCubeConfiguration.
 * @param operations  – Array von vorbereiteten XML-Strings für jede McsEditOperation
 */
export function buildEditBody(operations: string[]): string {
  return `<EditMultiCubeConfiguration xmlns="${EDIT_NS}">
  <editOperations>
    ${operations.join('\n    ')}
  </editOperations>
</EditMultiCubeConfiguration>`
}

// ─────────────────────────────────────────────────────────────────────────────
// McsAddCube
// ─────────────────────────────────────────────────────────────────────────────

export function buildMcsAddCube(
  cube: Pick<CubeDefinition, 'name' | 'scope' | 'owner' | 'nonListable' | 'directory'>,
  opts: { silentlyOverwrite?: boolean; addToDefaultSolution?: boolean } = {},
): string {
  return `<McsAddCube>
  <Cube name="${esc(cube.name)}"
        scope="${esc(cube.scope)}"
        ${cube.directory ? `directory="${esc(cube.directory)}"` : ''}
        ${cube.owner ? `owner="${esc(cube.owner)}"` : ''}
        non-listable="${cube.nonListable}" />
  <SilentlyOverWriteExistingCube>${opts.silentlyOverwrite ?? false}</SilentlyOverWriteExistingCube>
  <AddToDefaultSolution>${opts.addToDefaultSolution ?? true}</AddToDefaultSolution>
</McsAddCube>`
}

// ─────────────────────────────────────────────────────────────────────────────
// McsRemoveCube
// ─────────────────────────────────────────────────────────────────────────────

export function buildMcsRemoveCube(
  cubeName: string,
  opts: { silentlyIgnore?: boolean } = {},
): string {
  return `<McsRemoveCube>
  <CubeName>${esc(cubeName)}</CubeName>
  <SilentlyIgnoreNonExistentCube>${opts.silentlyIgnore ?? false}</SilentlyIgnoreNonExistentCube>
</McsRemoveCube>`
}

// ─────────────────────────────────────────────────────────────────────────────
// McsAddAssociations (PhysicalAssociation oder VirtualAssociation)
// ─────────────────────────────────────────────────────────────────────────────

export function buildMcsAddAssociation(
  assoc: AssociationDefinition,
  opts: { silentlyOverwrite?: boolean; addToDefaultSolution?: boolean } = {},
): string {
  return `<McsAddAssociations>
  ${buildAssociationXml(assoc)}
  <SilentlyOverWriteExistingAssociation>${opts.silentlyOverwrite ?? false}</SilentlyOverWriteExistingAssociation>
  <AddToDefaultSolution>${opts.addToDefaultSolution ?? true}</AddToDefaultSolution>
</McsAddAssociations>`
}

// ─────────────────────────────────────────────────────────────────────────────
// McsRemovePhysicalAssociation (entfernt auch abhängige virtuelle Verbindungen)
// ─────────────────────────────────────────────────────────────────────────────

export function buildMcsRemovePhysicalAssociation(
  associationId: string,
  opts: { silentlyIgnore?: boolean } = {},
): string {
  return `<McsRemovePhysicalAssociation>
  <AssociationIdentifier>${esc(associationId)}</AssociationIdentifier>
  <SilentlyIgnoreNonExistentAssociation>${opts.silentlyIgnore ?? false}</SilentlyIgnoreNonExistentAssociation>
</McsRemovePhysicalAssociation>`
}

// ─────────────────────────────────────────────────────────────────────────────
// McsRemoveAssociation (nur die spezifizierte Verbindung, prüft Referenzen)
// ─────────────────────────────────────────────────────────────────────────────

export function buildMcsRemoveAssociation(
  associationId: string,
  opts: { silentlyIgnore?: boolean; noValidation?: boolean } = {},
): string {
  return `<McsRemoveAssociation>
  <AssociationIdentifier>${esc(associationId)}</AssociationIdentifier>
  <SilentlyIgnoreNonExistentAssociation>${opts.silentlyIgnore ?? false}</SilentlyIgnoreNonExistentAssociation>
  <NoValidation>${opts.noValidation ?? false}</NoValidation>
</McsRemoveAssociation>`
}

// ─────────────────────────────────────────────────────────────────────────────
// McsUpdateOperationState
// ─────────────────────────────────────────────────────────────────────────────

export function buildMcsUpdateOperationState(
  associationId: string,
  state: OperationState,
  opts: { silentlyIgnore?: boolean } = {},
): string {
  return `<McsUpdateOperationState>
  <AssociationIdentifier>${esc(associationId)}</AssociationIdentifier>
  <OperationState>${esc(state)}</OperationState>
  <SilentlyIgnoreNonExistentAssociation>${opts.silentlyIgnore ?? false}</SilentlyIgnoreNonExistentAssociation>
</McsUpdateOperationState>`
}

// ─────────────────────────────────────────────────────────────────────────────
// Interne Hilfsfunktionen
// ─────────────────────────────────────────────────────────────────────────────

function buildAssociationXml(assoc: AssociationDefinition): string {
  const baseAttrs = buildBaseAttrs(assoc)
  const userDataXml = buildUserDataXml(assoc.userData ?? [])

  if (assoc.type === 'PhysicalAssociation') {
    return `<PhysicalAssociation ${baseAttrs}
      master="${esc(assoc.masterCubeName)}"
      detail="${esc(assoc.detailCubeName)}"
      state="${esc(assoc.operationState)}"
      xmlns="${MCS_NS}">
  ${assoc.masterKeyColumn   ? `<MasterKeyColumn>${esc(assoc.masterKeyColumn)}</MasterKeyColumn>`   : ''}
  ${assoc.detailKeyColumn   ? `<DetailKeyColumn>${esc(assoc.detailKeyColumn)}</DetailKeyColumn>`   : ''}
  <PrimaryKeyModes>${assoc.primaryKeyModes}</PrimaryKeyModes>
  <SecondaryKeyModes>${assoc.secondaryKeyModes}</SecondaryKeyModes>
  ${assoc.importBlockSize != null ? `<ImportBlockSize>${assoc.importBlockSize}</ImportBlockSize>` : ''}
  <HideFromSetCompound>${assoc.hideFromSetCompound}</HideFromSetCompound>
  ${userDataXml}
</PhysicalAssociation>`
  }

  if (assoc.type === 'CustomAssociation') {
    return `<CustomAssociation ${baseAttrs}
      master="${esc(assoc.masterCubeName)}"
      detail="${esc(assoc.detailCubeName)}"
      state="${esc(assoc.operationState)}"
      xmlns="${MCS_NS}">
  ${assoc.importerTypeName      ? `<ImporterTypeName>${esc(assoc.importerTypeName)}</ImporterTypeName>`           : ''}
  ${assoc.configurationFilePath ? `<ConfigurationFilePath>${esc(assoc.configurationFilePath)}</ConfigurationFilePath>` : ''}
  <HasAtMostOneMaster>${assoc.hasAtMostOneMaster}</HasAtMostOneMaster>
  <HasAtMostOneDetail>${assoc.hasAtMostOneDetail}</HasAtMostOneDetail>
  <HideFromSetCompound>${assoc.hideFromSetCompound}</HideFromSetCompound>
  ${userDataXml}
</CustomAssociation>`
  }

  // VirtualAssociation
  const refsXml = (assoc.references ?? [])
    .map(
      r => `<Association>
    <AssociationIdentifier>${esc(r.associationIdentifier)}</AssociationIdentifier>
    <ConnectMasterToPrevious>${r.connectMasterToPrevious}</ConnectMasterToPrevious>
  </Association>`,
    )
    .join('\n  ')

  return `<VirtualAssociation ${baseAttrs} xmlns="${MCS_NS}">
  ${refsXml}
  ${userDataXml}
</VirtualAssociation>`
}

function buildBaseAttrs(assoc: AssociationDefinition): string {
  const parts = [`id="${esc(assoc.identifier)}"`, `scope="${esc(assoc.scope)}"`]
  if (assoc.owner) parts.push(`owner="${esc(assoc.owner)}"`)
  if (assoc.lastModifiedBy) parts.push(`lastModifiedBy="${esc(assoc.lastModifiedBy)}"`)
  return parts.join(' ')
}

function buildUserDataXml(userData: { name: string; valueAsString: string | null }[]): string {
  return userData
    .map(
      ud =>
        `<UserData><Name>${esc(ud.name)}</Name><ValueAsString>${esc(ud.valueAsString ?? '')}</ValueAsString></UserData>`,
    )
    .join('\n  ')
}

/** XML-Sonderzeichen escapen (alle 5 XML-Sonderzeichen: & < > " ') */
export function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}
