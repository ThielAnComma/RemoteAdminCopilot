import { describe, it, expect } from 'vitest'
import {
  buildEditBody,
  buildMcsAddCube,
  buildMcsRemoveCube,
  buildMcsAddAssociation,
  buildMcsRemovePhysicalAssociation,
  buildMcsRemoveAssociation,
  buildMcsUpdateOperationState,
} from '@/api/xmlBuilder'
import type {
  RegularPhysicalAssociation,
  CustomPhysicalAssociation,
  VirtualAssociation,
} from '@/models'

// ─────────────────────────────────────────────────────────────────────────────
// Hilfsfunktionen
// ─────────────────────────────────────────────────────────────────────────────

/** Parst einen XML-String und gibt das Root-Element zurück. */
function parseXml(xml: string): Document {
  return new DOMParser().parseFromString(xml, 'text/xml')
}

function rootOf(xml: string): Element {
  return parseXml(xml).documentElement
}

function childText(el: Element, name: string): string | null {
  return el.querySelector(name)?.textContent ?? null
}

// ─────────────────────────────────────────────────────────────────────────────
// Test-Fixtures
// ─────────────────────────────────────────────────────────────────────────────

const physicalAssoc: RegularPhysicalAssociation = {
  type:                     'PhysicalAssociation',
  identifier:               'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  scope:                    'System',
  owner:                    'admin',
  lastModifiedBy:           'user1',
  lastModifiedUtc:          null,
  masterCubeName:           'Sales',
  detailCubeName:           'Products',
  operationState:           'Available',
  hideFromSetCompound:      false,
  masterKeyColumn:          'ProductID',
  detailKeyColumn:          'ID',
  primaryKeyModes:          4,
  secondaryKeyModes:        1,
  importBlockSize:          null,
  masterRoleIdentifier:     'ProductsRole',
  detailsRoleIdentifier:    'SalesRole',
  masterRoleHiddenToEndUser:  false,
  detailsRoleHiddenToEndUser: false,
  userData:                 [],
}

const customAssoc: CustomPhysicalAssociation = {
  type:                  'CustomAssociation',
  identifier:            'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  scope:                 'System',
  owner:                 null,
  lastModifiedBy:        null,
  lastModifiedUtc:       null,
  masterCubeName:        'Sales',
  detailCubeName:        'Products',
  operationState:        'Disabled',
  hideFromSetCompound:   true,
  importerTypeName:      'My.Importer, My.Assembly',
  configurationFilePath: 'C:\\config\\import.xml',
  hasAtMostOneMaster:    true,
  hasAtMostOneDetail:    false,
  masterRoleIdentifier:     null,
  detailsRoleIdentifier:    null,
  masterRoleHiddenToEndUser:  false,
  detailsRoleHiddenToEndUser: false,
  userData:              [],
}

const virtualAssoc: VirtualAssociation = {
  type:             'VirtualAssociation',
  identifier:       'cccccccc-cccc-cccc-cccc-cccccccccccc',
  scope:            'System',
  owner:            null,
  lastModifiedBy:   null,
  lastModifiedUtc:  null,
  masterCubeName:   null,
  detailCubeName:   null,
  references: [
    { associationIdentifier: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', connectMasterToPrevious: true },
    { associationIdentifier: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', connectMasterToPrevious: false },
  ],
  masterRoleIdentifier:     null,
  detailsRoleIdentifier:    null,
  masterRoleHiddenToEndUser:  false,
  detailsRoleHiddenToEndUser: false,
  userData:         [],
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('xmlBuilder', () => {

  describe('buildEditBody', () => {
    it('erzeugt ein EditMultiCubeConfiguration-Element', () => {
      const xml = buildEditBody(['<McsRemoveCube><CubeName>Test</CubeName></McsRemoveCube>'])
      const root = rootOf(xml)
      expect(root.localName).toBe('EditMultiCubeConfiguration')
    })

    it('enthält ein editOperations-Kind-Element', () => {
      const xml = buildEditBody(['<McsRemoveCube><CubeName>X</CubeName></McsRemoveCube>'])
      const root = rootOf(xml)
      expect(root.querySelector('editOperations')).not.toBeNull()
    })

    it('enthält alle übergebenen Operationen', () => {
      const xml = buildEditBody([
        '<McsAddCube><Cube name="A" /></McsAddCube>',
        '<McsAddCube><Cube name="B" /></McsAddCube>',
      ])
      const root = rootOf(xml)
      const ops = root.querySelectorAll('McsAddCube')
      expect(ops).toHaveLength(2)
    })

    it('gibt bei leerer Liste keinen Fehler', () => {
      const xml = buildEditBody([])
      expect(xml).toBeTruthy()
    })
  })

  describe('buildMcsAddCube', () => {
    it('erzeugt ein McsAddCube-Element', () => {
      const xml = buildMcsAddCube({ name: 'MyCube', scope: 'System', owner: null, nonListable: false, directory: null })
      expect(rootOf(xml).localName).toBe('McsAddCube')
    })

    it('setzt den Cube-Namen korrekt', () => {
      const xml = buildMcsAddCube({ name: 'Sales', scope: 'System', owner: null, nonListable: false, directory: null })
      const cube = rootOf(xml).querySelector('Cube')
      expect(cube?.getAttribute('name')).toBe('Sales')
    })

    it('setzt das owner-Attribut wenn vorhanden', () => {
      const xml = buildMcsAddCube({ name: 'X', scope: 'System', owner: 'admin', nonListable: false, directory: null })
      const cube = rootOf(xml).querySelector('Cube')
      expect(cube?.getAttribute('owner')).toBe('admin')
    })

    it('setzt das directory-Attribut wenn angegeben', () => {
      const xml = buildMcsAddCube({ name: 'X', scope: 'System', owner: null, nonListable: false, directory: 'C:\\Windows\\Temp' })
      const cube = rootOf(xml).querySelector('Cube')
      expect(cube?.getAttribute('directory')).toBe('C:\\Windows\\Temp')
    })

    it('l\u00e4sst directory-Attribut weg wenn null', () => {
      const xml = buildMcsAddCube({ name: 'X', scope: 'System', owner: null, nonListable: false, directory: null })
      const cube = rootOf(xml).querySelector('Cube')
      expect(cube?.getAttribute('directory')).toBeNull()
    })

    it('setzt SilentlyOverWriteExistingCube auf false als Standard', () => {
      const xml = buildMcsAddCube({ name: 'X', scope: 'System', owner: null, nonListable: false, directory: null })
      expect(childText(rootOf(xml), 'SilentlyOverWriteExistingCube')).toBe('false')
    })

    it('setzt AddToDefaultSolution auf true als Standard', () => {
      const xml = buildMcsAddCube({ name: 'X', scope: 'System', owner: null, nonListable: false, directory: null })
      expect(childText(rootOf(xml), 'AddToDefaultSolution')).toBe('true')
    })

    it('escapet Sonderzeichen im Namen', () => {
      const xml = buildMcsAddCube({ name: 'A & B <Test>', scope: 'System', owner: null, nonListable: false, directory: null })
      // Gültiges XML (kein Parsefehler)
      const doc = parseXml(xml)
      expect(doc.querySelector('parseerror')).toBeNull()
    })
  })

  describe('buildMcsRemoveCube', () => {
    it('erzeugt ein McsRemoveCube-Element', () => {
      const xml = buildMcsRemoveCube('Sales')
      expect(rootOf(xml).localName).toBe('McsRemoveCube')
    })

    it('enthält den Cube-Namen', () => {
      const xml = buildMcsRemoveCube('Sales')
      expect(childText(rootOf(xml), 'CubeName')).toBe('Sales')
    })

    it('setzt SilentlyIgnoreNonExistentCube auf false als Standard', () => {
      const xml = buildMcsRemoveCube('Sales')
      expect(childText(rootOf(xml), 'SilentlyIgnoreNonExistentCube')).toBe('false')
    })

    it('kann SilentlyIgnoreNonExistentCube auf true setzen', () => {
      const xml = buildMcsRemoveCube('Sales', { silentlyIgnore: true })
      expect(childText(rootOf(xml), 'SilentlyIgnoreNonExistentCube')).toBe('true')
    })
  })

  describe('buildMcsAddAssociation – PhysicalAssociation', () => {
    it('erzeugt ein McsAddAssociations-Element', () => {
      const xml = buildMcsAddAssociation(physicalAssoc)
      expect(rootOf(xml).localName).toBe('McsAddAssociations')
    })

    it('enthält ein PhysicalAssociation-Kind-Element', () => {
      const xml = buildMcsAddAssociation(physicalAssoc)
      expect(rootOf(xml).querySelector('PhysicalAssociation')).not.toBeNull()
    })

    it('setzt master- und detail-Attribute', () => {
      const xml = buildMcsAddAssociation(physicalAssoc)
      const el = rootOf(xml).querySelector('PhysicalAssociation')
      expect(el?.getAttribute('master')).toBe('Sales')
      expect(el?.getAttribute('detail')).toBe('Products')
    })

    it('setzt die id korrekt', () => {
      const xml = buildMcsAddAssociation(physicalAssoc)
      const el = rootOf(xml).querySelector('PhysicalAssociation')
      expect(el?.getAttribute('id')).toBe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
    })

    it('enthält MasterKeyColumn', () => {
      const xml = buildMcsAddAssociation(physicalAssoc)
      expect(childText(rootOf(xml), 'MasterKeyColumn')).toBe('ProductID')
    })

    it('erzeugt valides XML', () => {
      const xml = buildMcsAddAssociation(physicalAssoc)
      const doc = parseXml(buildEditBody([xml]))
      expect(doc.querySelector('parseerror')).toBeNull()
    })
  })

  describe('buildMcsAddAssociation – CustomAssociation', () => {
    it('enthält ein CustomAssociation-Kind-Element', () => {
      const xml = buildMcsAddAssociation(customAssoc)
      expect(rootOf(xml).querySelector('CustomAssociation')).not.toBeNull()
    })

    it('enthält ImporterTypeName', () => {
      const xml = buildMcsAddAssociation(customAssoc)
      expect(childText(rootOf(xml), 'ImporterTypeName')).toBe('My.Importer, My.Assembly')
    })

    it('setzt HasAtMostOneMaster korrekt', () => {
      const xml = buildMcsAddAssociation(customAssoc)
      expect(childText(rootOf(xml), 'HasAtMostOneMaster')).toBe('true')
    })
  })

  describe('buildMcsAddAssociation – VirtualAssociation', () => {
    it('enthält ein VirtualAssociation-Kind-Element', () => {
      const xml = buildMcsAddAssociation(virtualAssoc)
      expect(rootOf(xml).querySelector('VirtualAssociation')).not.toBeNull()
    })

    it('enthält alle Referenzen', () => {
      const xml = buildMcsAddAssociation(virtualAssoc)
      const refs = rootOf(xml).querySelectorAll('Association')
      expect(refs).toHaveLength(2)
    })

    it('setzt ConnectMasterToPrevious korrekt', () => {
      const xml = buildMcsAddAssociation(virtualAssoc)
      const refs = rootOf(xml).querySelectorAll('Association')
      expect(refs[0].querySelector('ConnectMasterToPrevious')?.textContent).toBe('true')
      expect(refs[1].querySelector('ConnectMasterToPrevious')?.textContent).toBe('false')
    })
  })

  describe('buildMcsRemovePhysicalAssociation', () => {
    it('erzeugt ein McsRemovePhysicalAssociation-Element', () => {
      const xml = buildMcsRemovePhysicalAssociation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
      expect(rootOf(xml).localName).toBe('McsRemovePhysicalAssociation')
    })

    it('enthält die AssociationIdentifier', () => {
      const xml = buildMcsRemovePhysicalAssociation('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
      expect(childText(rootOf(xml), 'AssociationIdentifier')).toBe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
    })
  })

  describe('buildMcsRemoveAssociation', () => {
    it('erzeugt ein McsRemoveAssociation-Element', () => {
      const xml = buildMcsRemoveAssociation('cccccccc-cccc-cccc-cccc-cccccccccccc')
      expect(rootOf(xml).localName).toBe('McsRemoveAssociation')
    })

    it('setzt NoValidation korrekt', () => {
      const xml = buildMcsRemoveAssociation('cccccccc-cccc-cccc-cccc-cccccccccccc', { noValidation: true })
      expect(childText(rootOf(xml), 'NoValidation')).toBe('true')
    })
  })

  describe('buildMcsUpdateOperationState', () => {
    it('erzeugt ein McsUpdateOperationState-Element', () => {
      const xml = buildMcsUpdateOperationState('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Disabled')
      expect(rootOf(xml).localName).toBe('McsUpdateOperationState')
    })

    it('setzt den OperationState korrekt', () => {
      const xml = buildMcsUpdateOperationState('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Disabled')
      expect(childText(rootOf(xml), 'OperationState')).toBe('Disabled')
    })
  })
})
