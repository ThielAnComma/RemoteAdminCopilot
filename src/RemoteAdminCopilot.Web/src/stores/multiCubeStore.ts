import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import { getMultiCubeConfig, editMultiCubeConfig } from '@/api/multiCubeApi'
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

  /** Lädt die gesamte Konfiguration vom Server. */
  async function load(): Promise<void> {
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

  /** Lädt die Konfiguration neu (z.B. nach einer Schreiboperation). */
  async function reload(): Promise<void> {
    await load()
  }

  // ── Datenräume ─────────────────────────────────────────────────────────────

  async function addCube(
    cube: Pick<CubeDefinition, 'name' | 'scope' | 'owner' | 'nonListable'>,
    opts: { silentlyOverwrite?: boolean; addToDefaultSolution?: boolean } = {},
  ): Promise<void> {
    await runEdit([buildMcsAddCube(cube, opts)])
  }

  async function removeCube(cubeName: string, silentlyIgnore = false): Promise<void> {
    await runEdit([buildMcsRemoveCube(cubeName, { silentlyIgnore })])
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
   * Sendet Edit-Operationen und lädt die Konfiguration danach neu.
   */
  async function runEdit(operations: string[]): Promise<void> {
    saving.value = true
    error.value  = null
    try {
      await editMultiCubeConfig(operations)
      await reload()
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

  // ─── Rückgabe ─────────────────────────────────────────────────────────────

  return {
    // State
    config,
    loading,
    saving,
    error,
    // Getters
    cubes,
    physicalAssociations,
    customAssociations,
    virtualAssociations,
    associations,
    isLoaded,
    // Actions
    load,
    reload,
    addCube,
    removeCube,
    addAssociation,
    removePhysicalAssociation,
    removeAssociation,
    updateOperationState,
  }
})
