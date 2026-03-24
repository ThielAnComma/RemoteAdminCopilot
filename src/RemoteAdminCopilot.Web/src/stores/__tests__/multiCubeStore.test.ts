import { describe, it, expect, vi, beforeEach } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { useMultiCubeStore } from '@/stores/multiCubeStore'
import type { MultiCubeConfig } from '@/models'

// ─────────────────────────────────────────────────────────────────────────────
// multiCubeApi mocken – isoliert den Store von echten HTTP-Calls
// ─────────────────────────────────────────────────────────────────────────────

vi.mock('@/api/multiCubeApi', () => ({
  getMultiCubeConfig:    vi.fn(),
  editMultiCubeConfig:   vi.fn(),
  getCubeConfiguration:  vi.fn().mockResolvedValue({ displayName: null, description: null }),
  setCubeConfiguration:  vi.fn(),
}))

// Nach dem Mock importieren, damit vi.fn() greift
import { getMultiCubeConfig, editMultiCubeConfig } from '@/api/multiCubeApi'

// ─────────────────────────────────────────────────────────────────────────────
// Test-Fixtures
// ─────────────────────────────────────────────────────────────────────────────

const MOCK_CONFIG: MultiCubeConfig = {
  version: 49,
  cubes: [
    { name: 'Sales',    scope: 'System', owner: null, nonListable: false, userData: [] },
    { name: 'Products', scope: 'System', owner: null, nonListable: false, userData: [] },
  ],
  physicalAssociations: [
    {
      type:                     'PhysicalAssociation',
      identifier:               'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      scope:                    'System',
      owner:                    null,
      lastModifiedBy:           null,
      lastModifiedUtc:          null,
      masterCubeName:           'Sales',
      detailCubeName:           'Products',
      operationState:           'Available',
      hideFromSetCompound:      false,
      masterKeyColumn:          'ID',
      detailKeyColumn:          'SalesID',
      primaryKeyModes:          4,
      secondaryKeyModes:        1,
      importBlockSize:          null,
      masterRoleIdentifier:     null,
      detailsRoleIdentifier:    null,
      masterRoleHiddenToEndUser: false,
      detailsRoleHiddenToEndUser: false,
      userData:                 [],
    },
  ],
  customAssociations:  [],
  virtualAssociations: [],
  solutions:           [],
  userData:            [],
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('useMultiCubeStore', () => {

  beforeEach(() => {
    // Frische Pinia-Instanz vor jedem Test
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  // ── Initialer State ─────────────────────────────────────────────────────────

  describe('Initialer State', () => {
    it('hat keine Konfiguration geladen', () => {
      const store = useMultiCubeStore()
      expect(store.config).toBeNull()
      expect(store.isLoaded).toBe(false)
    })

    it('ist nicht am Laden', () => {
      const store = useMultiCubeStore()
      expect(store.loading).toBe(false)
    })

    it('hat keinen Fehler', () => {
      const store = useMultiCubeStore()
      expect(store.error).toBeNull()
    })

    it('liefert leere Arrays für Cubes und Associations', () => {
      const store = useMultiCubeStore()
      expect(store.cubes).toHaveLength(0)
      expect(store.associations).toHaveLength(0)
    })
  })

  // ── load() ─────────────────────────────────────────────────────────────────

  describe('load()', () => {
    it('lädt die Konfiguration erfolgreich', async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValueOnce(MOCK_CONFIG)

      const store = useMultiCubeStore()
      await store.load()

      expect(store.config).toEqual(MOCK_CONFIG)
      expect(store.isLoaded).toBe(true)
      expect(store.error).toBeNull()
    })

    it('setzt loading auf true während des Ladens', async () => {
      let loadingDuringCall = false
      vi.mocked(getMultiCubeConfig).mockImplementationOnce(async () => {
        loadingDuringCall = true // wird innerhalb des Calls geprüft
        return MOCK_CONFIG
      })

      const store = useMultiCubeStore()
      const promise = store.load()
      expect(store.loading).toBe(true)
      await promise
      expect(store.loading).toBe(false)
      expect(loadingDuringCall).toBe(true)
    })

    it('setzt loading auf false auch bei Fehler', async () => {
      vi.mocked(getMultiCubeConfig).mockRejectedValueOnce(new Error('Netzwerkfehler'))

      const store = useMultiCubeStore()
      await store.load()

      expect(store.loading).toBe(false)
    })

    it('speichert den Fehlertext bei fehlgeschlagenem Laden', async () => {
      vi.mocked(getMultiCubeConfig).mockRejectedValueOnce(new Error('HTTP 401 Unauthorized'))

      const store = useMultiCubeStore()
      await store.load()

      expect(store.error).toBe('HTTP 401 Unauthorized')
      expect(store.config).toBeNull()
    })

    it('ruft getMultiCubeConfig genau einmal auf', async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValueOnce(MOCK_CONFIG)

      const store = useMultiCubeStore()
      await store.load()

      expect(getMultiCubeConfig).toHaveBeenCalledTimes(1)
    })
  })

  // ── Getter ──────────────────────────────────────────────────────────────────

  describe('Getter nach load()', () => {
    beforeEach(async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValue(MOCK_CONFIG)
      const store = useMultiCubeStore()
      await store.load()
    })

    it('cubes liefert die geladenen Datenräume', () => {
      const store = useMultiCubeStore()
      expect(store.cubes).toHaveLength(2)
      expect(store.cubes[0].name).toBe('Sales')
    })

    it('physicalAssociations liefert die geladenen Verbindungen', () => {
      const store = useMultiCubeStore()
      expect(store.physicalAssociations).toHaveLength(1)
    })

    it('associations liefert alle Verbindungstypen zusammen', () => {
      const store = useMultiCubeStore()
      // 1 Physical + 0 Custom + 0 Virtual = 1
      expect(store.associations).toHaveLength(1)
    })
  })

  // ── addCube() ───────────────────────────────────────────────────────────────

  describe('addCube()', () => {
    it('ruft editMultiCubeConfig auf und lädt danach neu', async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValue(MOCK_CONFIG)
      vi.mocked(editMultiCubeConfig).mockResolvedValueOnce(undefined)

      const store = useMultiCubeStore()
      await store.addCube({ name: 'NewCube', scope: 'System', owner: null, nonListable: false })

      expect(editMultiCubeConfig).toHaveBeenCalledTimes(1)
      // Nach dem Edit wird reload() aufgerufen
      expect(getMultiCubeConfig).toHaveBeenCalledTimes(1)
    })

    it('setzt saving auf false nach erfolgreichem Speichern', async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValue(MOCK_CONFIG)
      vi.mocked(editMultiCubeConfig).mockResolvedValueOnce(undefined)

      const store = useMultiCubeStore()
      await store.addCube({ name: 'X', scope: 'System', owner: null, nonListable: false })

      expect(store.saving).toBe(false)
    })

    it('setzt Fehler bei fehlgeschlagenem editMultiCubeConfig', async () => {
      vi.mocked(editMultiCubeConfig).mockRejectedValueOnce(new Error('SOAP-Fault: Zugriff verweigert'))

      const store = useMultiCubeStore()
      await expect(
        store.addCube({ name: 'X', scope: 'System', owner: null, nonListable: false })
      ).rejects.toThrow('SOAP-Fault: Zugriff verweigert')

      expect(store.error).toBe('SOAP-Fault: Zugriff verweigert')
      expect(store.saving).toBe(false)
    })
  })

  // ── removeCube() ────────────────────────────────────────────────────────────

  describe('removeCube()', () => {
    it('ruft editMultiCubeConfig auf und lädt danach neu', async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValue(MOCK_CONFIG)
      vi.mocked(editMultiCubeConfig).mockResolvedValueOnce(undefined)

      const store = useMultiCubeStore()
      await store.removeCube('Sales')

      expect(editMultiCubeConfig).toHaveBeenCalledTimes(1)
      expect(getMultiCubeConfig).toHaveBeenCalledTimes(1)
    })
  })

  // ── updateOperationState() ──────────────────────────────────────────────────

  describe('updateOperationState()', () => {
    it('ruft editMultiCubeConfig auf', async () => {
      vi.mocked(getMultiCubeConfig).mockResolvedValue(MOCK_CONFIG)
      vi.mocked(editMultiCubeConfig).mockResolvedValueOnce(undefined)

      const store = useMultiCubeStore()
      await store.updateOperationState('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Disabled')

      expect(editMultiCubeConfig).toHaveBeenCalledTimes(1)
    })
  })
})
