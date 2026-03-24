import { describe, it, expect } from 'vitest'
import { parseMultiCubeConfig } from '@/parser/multiCubeParser'

// ─────────────────────────────────────────────────────────────────────────────
// Test-XML-Fixtures
// ─────────────────────────────────────────────────────────────────────────────

const NS = 'http://www.comma-soft.com/CubeServer/MultiCubeConfiguration'

/** Minimales valides MultiCube-XML */
const MINIMAL_XML = `<?xml version="1.0" encoding="utf-8"?>
<MultiCube xmlns="${NS}" Version="49">
</MultiCube>`

/** Vollständiges XML mit allen Verbindungstypen */
const FULL_XML = `<?xml version="1.0" encoding="utf-8"?>
<MultiCube xmlns="${NS}" Version="49">

  <Cube name="Sales" scope="System" owner="admin" non-listable="false" />
  <Cube name="Products" scope="System" non-listable="true">
    <UserData><Name>CustomKey</Name><ValueAsString>CustomValue</ValueAsString></UserData>
  </Cube>

  <PhysicalAssociation
    id="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa"
    scope="System"
    owner="admin"
    lastModifiedBy="user1"
    master="Sales"
    detail="Products"
    state="Available">
    <MasterKeyColumn>ProductID</MasterKeyColumn>
    <DetailKeyColumn>ID</DetailKeyColumn>
    <PrimaryKeyModes>4</PrimaryKeyModes>
    <SecondaryKeyModes>1</SecondaryKeyModes>
    <HideFromSetCompound>false</HideFromSetCompound>
    <MasterRoleIdentifier>Products</MasterRoleIdentifier>
    <DetailsRoleIdentifier>Sales</DetailsRoleIdentifier>
    <LastModifiedUtc>2026-01-15T10:00:00Z</LastModifiedUtc>
    <UserData><Name>DisplayNameMaster</Name><ValueAsString>Sales-Seite</ValueAsString></UserData>
  </PhysicalAssociation>

  <CustomAssociation
    id="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb"
    scope="System"
    master="Sales"
    detail="Products"
    state="Disabled">
    <ImporterTypeName>My.Importer, My.Assembly</ImporterTypeName>
    <ConfigurationFilePath>C:/config/import.xml</ConfigurationFilePath>
    <HasAtMostOneMaster>true</HasAtMostOneMaster>
    <HasAtMostOneDetail>false</HasAtMostOneDetail>
    <HideFromSetCompound>true</HideFromSetCompound>
  </CustomAssociation>

  <VirtualAssociation
    id="cccccccc-cccc-cccc-cccc-cccccccccccc"
    scope="System">
    <Association>
      <AssociationIdentifier>aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa</AssociationIdentifier>
      <ConnectMasterToPrevious>true</ConnectMasterToPrevious>
    </Association>
    <Association>
      <AssociationIdentifier>bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb</AssociationIdentifier>
      <ConnectMasterToPrevious>false</ConnectMasterToPrevious>
    </Association>
  </VirtualAssociation>

  <Solution id="DefaultSolution">
    <Cube>Sales</Cube>
    <Cube>Products</Cube>
    <Association>aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa</Association>
    <LastModifiedBy>admin</LastModifiedBy>
    <LastModifiedUtc>2026-01-10T08:00:00Z</LastModifiedUtc>
    <ProcessRemotely>false</ProcessRemotely>
    <IsTriggerDeactivated>true</IsTriggerDeactivated>
  </Solution>

</MultiCube>`

/** XML in einem SOAP-Envelope (wie es SOAP 1.1 zurückgibt) */
const SOAP_WRAPPED_XML = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"
               xmlns:xsd="http://www.w3.org/2001/XMLSchema">
  <soap:Body>
    <GetMultiCubeConfigurationResponse xmlns="http://www.comma-soft.com/CubeServer/Mapper">
      <GetMultiCubeConfigurationResult>
        <MultiCube xmlns="${NS}" Version="49">
          <Cube name="WrappedCube" scope="System" non-listable="false" />
        </MultiCube>
      </GetMultiCubeConfigurationResult>
    </GetMultiCubeConfigurationResponse>
  </soap:Body>
</soap:Envelope>`

// ─────────────────────────────────────────────────────────────────────────────
// Hilfsfunktion: String → Document
// ─────────────────────────────────────────────────────────────────────────────

function parse(xml: string) {
  const doc = new DOMParser().parseFromString(xml, 'text/xml')
  return parseMultiCubeConfig(doc)
}

// ─────────────────────────────────────────────────────────────────────────────
// Tests
// ─────────────────────────────────────────────────────────────────────────────

describe('multiCubeParser', () => {

  describe('Basis-Parsing', () => {
    it('parst ein minimales XML-Dokument ohne Fehler', () => {
      const config = parse(MINIMAL_XML)
      expect(config).toBeDefined()
      expect(config.version).toBe(49)
      expect(config.cubes).toHaveLength(0)
      expect(config.physicalAssociations).toHaveLength(0)
      expect(config.customAssociations).toHaveLength(0)
      expect(config.virtualAssociations).toHaveLength(0)
      expect(config.solutions).toHaveLength(0)
    })

    it('wirft einen Fehler bei falschem Root-Element', () => {
      const xml = `<WrongRoot />`
      const doc = new DOMParser().parseFromString(xml, 'text/xml')
      expect(() => parseMultiCubeConfig(doc)).toThrow(/MultiCube/)
    })

    it('wirft einen Fehler bei ungültigem XML', () => {
      const xml = `not xml at all <<<`
      const doc = new DOMParser().parseFromString(xml, 'text/xml')
      // jsdom parst ungültiges XML als parsererror-Dokument
      expect(() => parseMultiCubeConfig(doc)).toThrow()
    })
  })

  describe('CubeDefinition-Parsing', () => {
    it('parst zwei Cubes korrekt', () => {
      const config = parse(FULL_XML)
      expect(config.cubes).toHaveLength(2)
    })

    it('liest alle Attribute des ersten Cube', () => {
      const config = parse(FULL_XML)
      const sales = config.cubes[0]
      expect(sales.name).toBe('Sales')
      expect(sales.scope).toBe('System')
      expect(sales.owner).toBe('admin')
      expect(sales.nonListable).toBe(false)
    })

    it('liest nonListable=true', () => {
      const config = parse(FULL_XML)
      const products = config.cubes[1]
      expect(products.nonListable).toBe(true)
    })

    it('parst UserData eines Cube', () => {
      const config = parse(FULL_XML)
      const products = config.cubes[1]
      expect(products.userData).toHaveLength(1)
      expect(products.userData[0].name).toBe('CustomKey')
      expect(products.userData[0].valueAsString).toBe('CustomValue')
    })
  })

  describe('PhysicalAssociation-Parsing', () => {
    it('parst eine PhysicalAssociation', () => {
      const config = parse(FULL_XML)
      expect(config.physicalAssociations).toHaveLength(1)
    })

    it('liest alle Felder der PhysicalAssociation', () => {
      const config = parse(FULL_XML)
      const assoc = config.physicalAssociations[0]
      expect(assoc.type).toBe('PhysicalAssociation')
      expect(assoc.identifier).toBe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
      expect(assoc.masterCubeName).toBe('Sales')
      expect(assoc.detailCubeName).toBe('Products')
      expect(assoc.operationState).toBe('Available')
      expect(assoc.masterKeyColumn).toBe('ProductID')
      expect(assoc.detailKeyColumn).toBe('ID')
      expect(assoc.primaryKeyModes).toBe(4)
      expect(assoc.secondaryKeyModes).toBe(1)
      expect(assoc.hideFromSetCompound).toBe(false)
      expect(assoc.owner).toBe('admin')
      expect(assoc.lastModifiedBy).toBe('user1')
    })

    it('parst UserData der PhysicalAssociation', () => {
      const config = parse(FULL_XML)
      const assoc = config.physicalAssociations[0]
      expect(assoc.userData).toHaveLength(1)
      expect(assoc.userData[0].name).toBe('DisplayNameMaster')
      expect(assoc.userData[0].valueAsString).toBe('Sales-Seite')
    })
  })

  describe('CustomAssociation-Parsing', () => {
    it('parst eine CustomAssociation', () => {
      const config = parse(FULL_XML)
      expect(config.customAssociations).toHaveLength(1)
    })

    it('liest alle Felder der CustomAssociation', () => {
      const config = parse(FULL_XML)
      const assoc = config.customAssociations[0]
      expect(assoc.type).toBe('CustomAssociation')
      expect(assoc.identifier).toBe('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
      expect(assoc.operationState).toBe('Disabled')
      expect(assoc.importerTypeName).toBe('My.Importer, My.Assembly')
      expect(assoc.configurationFilePath).toBe('C:/config/import.xml')
      expect(assoc.hasAtMostOneMaster).toBe(true)
      expect(assoc.hasAtMostOneDetail).toBe(false)
      expect(assoc.hideFromSetCompound).toBe(true)
    })
  })

  describe('VirtualAssociation-Parsing', () => {
    it('parst eine VirtualAssociation', () => {
      const config = parse(FULL_XML)
      expect(config.virtualAssociations).toHaveLength(1)
    })

    it('liest die Referenzen der VirtualAssociation', () => {
      const config = parse(FULL_XML)
      const assoc = config.virtualAssociations[0]
      expect(assoc.type).toBe('VirtualAssociation')
      expect(assoc.identifier).toBe('cccccccc-cccc-cccc-cccc-cccccccccccc')
      expect(assoc.references).toHaveLength(2)
      expect(assoc.references[0].associationIdentifier).toBe('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa')
      expect(assoc.references[0].connectMasterToPrevious).toBe(true)
      expect(assoc.references[1].associationIdentifier).toBe('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')
      expect(assoc.references[1].connectMasterToPrevious).toBe(false)
    })
  })

  describe('SolutionDefinition-Parsing', () => {
    it('parst eine Solution', () => {
      const config = parse(FULL_XML)
      expect(config.solutions).toHaveLength(1)
    })

    it('liest alle Felder der Solution', () => {
      const config = parse(FULL_XML)
      const sol = config.solutions[0]
      expect(sol.name).toBe('DefaultSolution')
      expect(sol.cubes).toEqual(['Sales', 'Products'])
      expect(sol.associations).toEqual(['aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'])
      expect(sol.lastModifiedBy).toBe('admin')
      expect(sol.processRemotely).toBe(false)
      expect(sol.isTriggerDeactivated).toBe(true)
    })
  })

  describe('SOAP-Envelope-Wrapping', () => {
    it('parst ein MultiCube innerhalb eines SOAP-Envelopes', () => {
      const config = parse(SOAP_WRAPPED_XML)
      expect(config.cubes).toHaveLength(1)
      expect(config.cubes[0].name).toBe('WrappedCube')
    })
  })
})
