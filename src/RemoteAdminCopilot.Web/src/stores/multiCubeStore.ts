import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getMultiCubeConfig, editMultiCubeConfig, getCubeConfiguration, setCubeConfiguration } from '@/api/multiCubeApi'
import {
  buildMcsAddCube,
  buildMcsRemoveCube,
  buildMcsAddAssociation,
  buildMcsRemovePhysicalAssociation,
  buildMcsRemoveAssociation,
  buildMcsUpdateOperationState,
} from '@/api/xmlBuilder'
import { allAssociations } from '@/models'
import type {
  MultiCubeConfig,
  CubeDefinition,
  CubeDetails,
  AssociationDefinition,
  RegularPhysicalAssociation,
  CustomPhysicalAssociation,
  VirtualAssociation,
  OperationState,
} from '@/models'

export const useMultiCubeStore = defineStore('multiCube', () => {
  // ─── State ────────────────────────────────────────────────────────────────

  const config      = ref<MultiCubeConfig | null>(null)
  const loading     = ref(false)
  const saving      = ref(false)
  const error       = ref<string | null>(null)
  const cubeDetails = ref<Record<string, CubeDetails>>({})
  /** Zeigt an, dass GetCubeConfiguration-Requests im Hintergrund laufen. */
  const loadingDetails = ref(false)

  // ─── Getters ──────────────────────────────────────────────────────────────

  const cubes = computed<CubeDefinition[]>(
    () => config.value?.cubes ?? [],
  )

  const physicalAssociations = computed<RegularPhysicalAssociation[]>(
    () => config.value?.physicalAssociations ?? [],
  )

  const customAssociations = computed<CustomPhysicalAssociation[]>(
    () => config.value?.customAssociations ?? [],
  )

  const virtualAssociations = computed<VirtualAssociation[]>(
    () => config.value?.virtualAssociations ?? [],
  )

  const associations = computed<AssociationDefinition[]>(
    () => config.value ? allAssociations(config.value) : [],
  )

  const isLoaded = computed(() => config.value !== null)

  // ─── Actions ──────────────────────────────────────────────────────────────

  /** Lädt die gesamte Konfiguration vom Server (inkl. Details). */
  async function load(): Promise<void> {
    loading.value = true
    error.value   = null
    try {
      config.value = await getMultiCubeConfig()
      // Details (Anzeigename, Beschreibung) im Hintergrund nachladen –
      // kein Blockieren der Tabelle; Felder zeigen zunächst „—"
      loadCubeDetails()
    } catch (e) {
      error.value = formatError(e)
    } finally {
      loading.value = false
    }
  }

  /**
   * Lädt nur die MultiCube-Konfiguration neu, OHNE cubeDetails zu überschreiben.
   * Wird nach Schreiboperationen verwendet, damit laufende oder bereits gesetzte
   * Detail-Werte nicht durch einen parallelen Hintergrund-Fetch überschrieben werden.
   */
  async function reloadConfig(): Promise<void> {
    loading.value = true
    error.value   = null
    try {
      config.value = await getMultiCubeConfig()
    } catch (e) {
      error.value = formatError(e)
    } finally {
      loading.value = false
    }
  }

  /** Lädt Anzeigename + Beschreibung aller Cubes in Chunks von max. 5 parallelen Requests. */
  async function loadCubeDetails(): Promise<void> {
    const names = config.value?.cubes.map(c => c.name) ?? []
    if (names.length === 0) {
      loadingDetails.value = false // NEW-05: defensiver Reset
      return
    }

    const CHUNK_SIZE = 5
    loadingDetails.value = true
    const map: Record<string, CubeDetails> = {}

    try {
      for (let i = 0; i < names.length; i += CHUNK_SIZE) {
        const chunk = names.slice(i, i + CHUNK_SIZE)
        const settled = await Promise.allSettled(
          chunk.map(async name => {
            const details = await getCubeConfiguration(name)
            return { name, details } as const
          }),
        )
        for (const r of settled) {
          if (r.status === 'fulfilled') {
            map[r.value.name] = r.value.details
          } else {
            console.warn('[multiCubeStore] getCubeConfiguration fehlgeschlagen:', r.reason)
          }
        }
        // NEW-02: Nach jedem Chunk sofort sichtbar machen
        cubeDetails.value = { ...map }
      }
    } finally {
      loadingDetails.value = false
    }
  }

  // ── Datenräume ─────────────────────────────────────────────────────────────

  async function addCube(
    cube: Pick<CubeDefinition, 'name' | 'scope' | 'owner' | 'nonListable' | 'directory'>,
    opts: { silentlyOverwrite?: boolean; addToDefaultSolution?: boolean } = {},
  ): Promise<void> {
    await runEdit([buildMcsAddCube(cube, opts)])
  }

  async function removeCube(cubeName: string, silentlyIgnore = false): Promise<void> {
    await runEdit([buildMcsRemoveCube(cubeName, { silentlyIgnore })])
  }

  /** Aktualisiert Owner, Anzeigename, Beschreibung und Verzeichnis eines Datenraums. */
  async function updateCubeDetails(
    cubeName: string,
    owner: string | null,
    displayName: string | null,
    description: string | null,
    directory: string | null = null,
  ): Promise<void> {
    saving.value = true
    error.value  = null
    try {
      await setCubeConfiguration(cubeName, owner, displayName, description, directory)
      // Lokal sofort aktualisieren – kein vollständiger Reload nötig
      cubeDetails.value = {
        ...cubeDetails.value,
        [cubeName]: { displayName, description },
      }
      // Konfiguration neu laden damit owner/directory sichtbar werden
      await reloadConfig()
    } catch (e) {
      error.value = formatError(e)
      throw e
    } finally {
      saving.value = false
    }
  }

  // ── Verbindungen ───────────────────────────────────────────────────────────

  async function addAssociation(
    assoc: AssociationDefinition,
    opts: { silentlyOverwrite?: boolean; addToDefaultSolution?: boolean } = {},
  ): Promise<void> {
    await runEdit([buildMcsAddAssociation(assoc, opts)])
  }

  /**
   * Entfernt eine physikalische Verbindung inklusive aller abhängigen
   * virtuellen Verbindungen.
   */
  async function removePhysicalAssociation(
    associationId: string,
    silentlyIgnore = false,
  ): Promise<void> {
    await runEdit([buildMcsRemovePhysicalAssociation(associationId, { silentlyIgnore })])
  }

  /**
   * Entfernt eine virtuelle Verbindung (oder physikalische, wenn keine
   * Abhängigkeiten bestehen). Prüft Referenzen vor dem Löschen.
   */
  async function removeAssociation(
    associationId: string,
    opts: { silentlyIgnore?: boolean; noValidation?: boolean } = {},
  ): Promise<void> {
    await runEdit([buildMcsRemoveAssociation(associationId, opts)])
  }

  async function updateOperationState(
    associationId: string,
    state: OperationState,
    silentlyIgnore = false,
  ): Promise<void> {
    await runEdit([buildMcsUpdateOperationState(associationId, state, { silentlyIgnore })])
  }

  // ─── Internes ─────────────────────────────────────────────────────────────

  /**
   * Sendet Edit-Operationen und lädt danach nur die Cube-Liste neu –
   * bewusst OHNE loadCubeDetails, um laufende Detail-Fetches nicht
   * mit veralteten Serverdaten zu überschreiben.
   */
  async function runEdit(operations: string[]): Promise<void> {
    saving.value = true
    error.value  = null
    try {
      await editMultiCubeConfig(operations)
      await reloadConfig()
    } catch (e) {
      error.value = formatError(e)
      throw e // Weitergabe an die UI für spezifische Fehlerbehandlung
    } finally {
      saving.value = false
    }
  }

  function formatError(e: unknown): string {
    if (e instanceof Error) return e.message
    return String(e)
  }

  function clearError(): void {
    error.value = null
  }

  // ─── Rückgabe ─────────────────────────────────────────────────────────────

  return {
    // State
    config,
    loading,
    saving,
    error,
    cubeDetails,
    loadingDetails,
    // Getters
    cubes,
    physicalAssociations,
    customAssociations,
    virtualAssociations,
    associations,
    isLoaded,
    // Actions
    load,
    loadCubeDetails,
    addCube,
    removeCube,
    updateCubeDetails,
    clearError,
    addAssociation,
    removePhysicalAssociation,
    removeAssociation,
    updateOperationState,
  }
})
