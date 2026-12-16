/**
 * GOS3
 * file: cd1GpaHvacSurvey.test.ts
 * responsibility: 100% branch/line/function/statement coverage for CD1 GPA Osasco CAD/HVAC survey kernel, SIRGAS 2000 UTM 23S projection, VUC governance, DXF/IFC round-trip, and SQLite persistence
 * owner: turbix-platform / parametrIX-integration
 * version: 0.1.0
 * date: 2026-12-16
 * directory: tests
 * status: active
 * tests: unit, integration, vuc
 * gates: gos3-header, coverage-100-lines-branches, vuc
 */

import { describe, expect, it } from 'vitest';
import {
  CD1_FIELD_PROTOCOL_SPECS,
  CD1_GPA_PUBLISHED_SECTORS,
  CD1_GPA_SITE_IDENTITY,
  CD1_HVAC_ARCHITECTURES,
  CD1_HVAC_FRONTS,
  CD1_INITIAL_INGESTION_SLOTS,
  buildCd1ProvisionalViewportModel,
  buildCd1VucEvidenceReport,
  buildInitialCd1GeoTree,
  classifyCd1IngestedFile,
  createInitialCd1GpaSurveyState,
  evaluateCd1SurveyVuc,
  evaluateHvacItemVuc,
  exportCd1ProvisionalDxf,
  exportCd1ProvisionalIfc,
  isNonFieldOrigin,
  parseHvacInventoryCsv,
  parseTopographicCsvPoints,
  sirgas2000UtmToCd1Local,
  updateGeoNodeVerification,
  validateFieldMeasurementEvidence,
  validateFieldPhotoEvidence,
  validatePublishedAreaSum,
  validateVerticalDatumElevation,
  wgs84ToSirgas2000Utm23S,
  type Cd1HvacSurveyItem,
} from '../src/kernel/cd1GpaHvacSurvey';
import { parseDXF, parseSTEPorIFC } from '../src/kernel/cadFormats';
import { ParametrixSqliteStore } from '../src/server/sqliteStore';

function buildVerifiedHvacItem(overrides?: Partial<Cd1HvacSurveyItem>): Cd1HvacSurveyItem {
  return {
    id: 'hvac-chiller-01',
    tag: 'CHILLER-A0-01',
    frontId: 'HVAC-01',
    architecture: 'process-refrigeration',
    sectorId: 'BUILDING_A_LEVEL_00',
    cadObjectId: 'CAD-CHILLER-A0-01',
    brand: 'Trane',
    model: 'RTAF-150',
    capacityLabel: '150 TR',
    assetCode: 'GPA-CD1-00142',
    powerSupply: '380V 3F 60Hz',
    operationalState: 'Operando nominal',
    positionLocal: {
      originId: 'CD1-LOCAL-001',
      xM: 42.5,
      yM: 18.2,
      zM: 0.4,
      floorLabel: 'LEVEL_00',
    },
    connectionsSummary: 'QGBT-A0 disjuntor 250A + água gelada DN100 + Modbus RS485',
    pipingSummary: 'Aço carbono DN100 com elastomérico 25 mm e barreira de vapor',
    airDistributionSummary: 'Duto chapa galvanizada 900x450 mm para doca refrigerada',
    automationSummary: 'Controlador Tracer UC800 + NTCs entrada/saída via BACnet IP',
    performanceSummary: 'Temp entrada 12.1°C, saída 7.0°C, vazão 24 m³/h, sem alarmes',
    platePhoto: {
      photoId: 'IMG-PLACA-001',
      kind: 'nameplate',
      capturedAt: '2026-12-16T10:00:00Z',
      location: 'Bloco A L00 eixo B3',
      orientationDeg: 90,
      cadObjectId: 'CAD-CHILLER-A0-01',
    },
    contextPhoto: {
      photoId: 'IMG-CTX-001',
      kind: 'context',
      capturedAt: '2026-12-16T10:02:00Z',
      location: 'Sala técnica Bloco A L00',
      orientationDeg: 180,
      cadObjectId: 'CAD-CHILLER-A0-01',
    },
    measurement: {
      instrument: 'Trena laser GLM 120 + termoanemômetro calibrado',
      method: 'Amarração em dois pilares + medição de vazão ultrassônica',
      accuracySpec: '±1.5 mm / ±0.2 °C',
      evidenceOrigin: 'field-measurement',
      recordedAt: '2026-12-16T10:10:00Z',
    },
    evidenceOrigin: 'field-measurement',
    ...overrides,
  };
}

describe('cd1GpaHvacSurvey kernel', () => {
  it('validates published documentary sector areas sum exactly to 127,435.70 m² and all start UNVERIFIED', () => {
    const check = validatePublishedAreaSum();
    expect(check.sumM2).toBe(127435.7);
    expect(check.expectedTotalM2).toBe(127435.7);
    expect(check.matchesExact).toBe(true);
    expect(CD1_GPA_PUBLISHED_SECTORS).toHaveLength(5);
    expect(CD1_GPA_PUBLISHED_SECTORS.every((s) => s.vucStatus === 'UNVERIFIED' && !s.isFieldMeasured)).toBe(true);
    expect(CD1_HVAC_FRONTS).toHaveLength(5);
    expect(CD1_HVAC_ARCHITECTURES).toHaveLength(5);
    expect(CD1_FIELD_PROTOCOL_SPECS).toHaveLength(7);
    expect(CD1_INITIAL_INGESTION_SLOTS).toHaveLength(7);
  });

  it('projects WGS84 to SIRGAS 2000 / UTM 23S (EPSG:31983) and transforms to CD1-LOCAL-001', () => {
    const utmSouth = wgs84ToSirgas2000Utm23S(
      CD1_GPA_SITE_IDENTITY.provisionalReferenceLatDeg,
      CD1_GPA_SITE_IDENTITY.provisionalReferenceLonDeg
    );
    expect(utmSouth.epsg).toBe('EPSG:31983');
    expect(utmSouth.zone).toBe('23S');
    expect(utmSouth.eastingM).toBeGreaterThan(310000);
    expect(utmSouth.eastingM).toBeLessThan(330000);
    expect(utmSouth.northingM).toBeGreaterThan(7390000);
    expect(utmSouth.northingM).toBeLessThan(7410000);

    // Also test northern hemisphere branch for full coverage
    const utmNorth = wgs84ToSirgas2000Utm23S(10.0, -45.0);
    expect(utmNorth.northingM).toBeGreaterThan(1000000);
    expect(utmNorth.northingM).toBeLessThan(2000000);

    expect(() => wgs84ToSirgas2000Utm23S(95, -46)).toThrow();
    expect(() => wgs84ToSirgas2000Utm23S(Number.NaN, -46)).toThrow();

    const state = createInitialCd1GpaSurveyState('2026-12-16T12:00:00Z');
    const localWithoutOriginElev = sirgas2000UtmToCd1Local(
      { ...utmSouth, eastingM: utmSouth.eastingM + 10, northingM: utmSouth.northingM + 5 },
      state.localOrigin,
      742.5,
      'LEVEL_00'
    );
    expect(localWithoutOriginElev.xM).toBeCloseTo(10, 2);
    expect(localWithoutOriginElev.yM).toBeCloseTo(5, 2);
    expect(localWithoutOriginElev.zM).toBe(742.5);

    const localWithOriginElev = sirgas2000UtmToCd1Local(
      { ...utmSouth, eastingM: utmSouth.eastingM + 10, northingM: utmSouth.northingM },
      { ...state.localOrigin, elevationM: 740.0, azimuthDeg: 90 },
      742.5,
      'LEVEL_01'
    );
    expect(localWithOriginElev.zM).toBeCloseTo(2.5, 3);
    expect(localWithOriginElev.yM).toBeCloseTo(-10, 2);
  });

  it('strictly blocks Google Earth / SRTM / photo-estimate altitudes from engineering elevation', () => {
    expect(validateVerticalDatumElevation('google-earth', 742, 'SIRGAS2000-IMBITUBA').allowedForEngineering).toBe(false);
    expect(validateVerticalDatumElevation('srtm', 742, 'RN-IBGE').allowedForEngineering).toBe(false);
    expect(validateVerticalDatumElevation('photo-estimate', 742, 'LOCAL-BENCHMARK-LEVELING').allowedForEngineering).toBe(false);
    expect(validateVerticalDatumElevation('topographic-leveling', 742, 'UNVALIDATED').allowedForEngineering).toBe(false);
    expect(validateVerticalDatumElevation('topographic-leveling', null, 'SIRGAS2000-IMBITUBA').allowedForEngineering).toBe(false);

    const valid = validateVerticalDatumElevation('topographic-leveling', 742.315, 'SIRGAS2000-IMBITUBA');
    expect(valid.allowedForEngineering).toBe(true);
    expect(valid.vucStatus).toBe('PASS');
    expect(valid.reason).toContain('742.315 m');
  });

  it('manages CD1-GEO tree verification and prevents PASS for provisional references', () => {
    const tree = buildInitialCd1GeoTree();
    expect(tree).toHaveLength(11);
    expect(tree.every((n) => n.vucStatus === 'UNVERIFIED')).toBe(true);

    const stillUnverified = updateGeoNodeVerification(tree, 'SITE_BOUNDARY', 'provisional-reference', '');
    expect(stillUnverified.find((n) => n.id === 'SITE_BOUNDARY')?.vucStatus).toBe('UNVERIFIED');

    const verified = updateGeoNodeVerification(
      tree,
      'SITE_BOUNDARY',
      'topographic-survey',
      'Poligonal fechada Estação Total ART-2026',
      '2026-12-16T12:00:00Z'
    );
    expect(verified.find((n) => n.id === 'SITE_BOUNDARY')?.vucStatus).toBe('PASS');
    expect(verified.find((n) => n.id === 'BUILDING_A')?.vucStatus).toBe('UNVERIFIED');
  });

  it('enforces VUC field protocol on HVAC items and blocks PASS from photo/aerial interpretation', () => {
    expect(isNonFieldOrigin('aerial-image')).toBe(true);
    expect(isNonFieldOrigin('photo-interpretation')).toBe(true);
    expect(isNonFieldOrigin('public-prospectus')).toBe(true);
    expect(isNonFieldOrigin('field-measurement')).toBe(false);

    expect(validateFieldPhotoEvidence(undefined).valid).toBe(false);
    expect(
      validateFieldPhotoEvidence({
        photoId: '',
        kind: 'nameplate',
        capturedAt: '',
        location: '',
        orientationDeg: 400,
        cadObjectId: '',
      }).valid
    ).toBe(false);

    expect(validateFieldMeasurementEvidence(undefined).valid).toBe(false);
    expect(
      validateFieldMeasurementEvidence({
        instrument: 'Foto',
        method: 'Visual',
        accuracySpec: 'N/A',
        evidenceOrigin: 'aerial-image',
        recordedAt: '2026-12-16T10:00:00Z',
      }).blockedByNonFieldOrigin
    ).toBe(true);
    expect(
      validateFieldMeasurementEvidence({
        instrument: '',
        method: 'Trena',
        accuracySpec: '±2mm',
        evidenceOrigin: 'field-measurement',
        recordedAt: '2026-12-16T10:00:00Z',
      }).valid
    ).toBe(false);

    // Full valid field item -> PASS
    const passEval = evaluateHvacItemVuc(buildVerifiedHvacItem());
    expect(passEval.overallStatus).toBe('PASS');
    expect(passEval.blockedByPhotoOrAerialRule).toBe(false);
    expect(passEval.pendingItems).toHaveLength(0);

    // Same item with photo-interpretation origin -> blocked UNVERIFIED even with photos present
    const blockedEval = evaluateHvacItemVuc(
      buildVerifiedHvacItem({ evidenceOrigin: 'photo-interpretation' })
    );
    expect(blockedEval.overallStatus).toBe('UNVERIFIED');
    expect(blockedEval.blockedByPhotoOrAerialRule).toBe(true);
    expect(blockedEval.checks[0].detail).toContain('UNVERIFIED');

    // Item missing coordinates and photos -> UNVERIFIED
    const incompleteEval = evaluateHvacItemVuc(
      buildVerifiedHvacItem({
        platePhoto: undefined,
        contextPhoto: undefined,
        measurement: undefined,
        positionLocal: { originId: 'CD1-LOCAL-001', xM: 1, yM: 2, zM: null, floorLabel: '' },
        connectionsSummary: '',
        pipingSummary: '',
        airDistributionSummary: '',
        automationSummary: '',
        performanceSummary: '',
      })
    );
    expect(incompleteEval.overallStatus).toBe('UNVERIFIED');
    expect(incompleteEval.pendingItems).toHaveLength(7);
  });

  it('classifies all file formats across the 7 ingestion slots honestly', () => {
    expect(classifyCd1IngestedFile({ filename: 'planta_bloco_a.dxf', sizeBytes: 1024 }).slotId).toBe('arch-struct-plans');
    expect(classifyCd1IngestedFile({ filename: 'modelo.ipt', sizeBytes: 2048 }).diagnosticNote).toContain('OLE2/ACIS');
    expect(classifyCd1IngestedFile({ filename: 'dutos_hvac.dwg', sizeBytes: 4096 }).slotId).toBe('hvac-plans-diagrams');
    expect(classifyCd1IngestedFile({ filename: 'planta_ref.pdf', sizeBytes: 5120 }).capability).toBe('document-reference-needs-conversion');
    expect(classifyCd1IngestedFile({ filename: 'foto_placa_chiller.jpg', sizeBytes: 900 }).slotId).toBe('equipment-nameplate-photos');
    expect(classifyCd1IngestedFile({ filename: 'fachada_bloco_b.png', sizeBytes: 900 }).slotId).toBe('site-photos');
    expect(classifyCd1IngestedFile({ filename: 'inventario_equipamentos.csv', sizeBytes: 400 }).slotId).toBe('equipment-inventory');
    expect(classifyCd1IngestedFile({ filename: 'pontos_topografia_pilares.csv', sizeBytes: 400 }).slotId).toBe('topography-columns');
    expect(classifyCd1IngestedFile({ filename: 'quadro_modbus_bacnet.pdf', sizeBytes: 400 }).slotId).toBe('automation-panels');
    expect(classifyCd1IngestedFile({ filename: '   ', sizeBytes: -5, explicitSlotId: 'site-photos' }).sizeBytes).toBe(0);
    expect(classifyCd1IngestedFile({ filename: 'arquivo_sem_ext', sizeBytes: 10 }).capability).toBe('unsupported-needs-triage');
  });

  it('parses topographic CSV (UTM + WGS84 + Google Earth block) and HVAC inventory CSV', () => {
    const state = createInitialCd1GpaSurveyState('2026-12-16T12:00:00Z');
    expect(parseTopographicCsvPoints('only_header', state.localOrigin).rejectedRows).toHaveLength(1);

    const topoCsv = [
      'id;label;sector;easting_m;northing_m;lat;lon;elevation_m;vertical_datum;vertical_source;instrument;method;accuracy',
      'M01;Pilar A1;BUILDING_A_LEVEL_00;318000.5;7400500.2;;;742.1;SIRGAS2000-IMBITUBA;topographic-leveling;Leica TS07;Poligonal;±2mm',
      ';;BUILDING_A_LEVEL_01;;;-23.4958;-46.7824;;UNVALIDATED;unknown-source;;;',
      'M03;SemInstrumento;INVALID_SEC;;;-23.495;-46.782;743.0;RN-IBGE;gnss-rtk-geoid;;;',
      'M04;BadLat;BUILDING_B;;;99.0;-46.782;740.0;RN-IBGE;gnss-rtk-geoid;RTK;RTK;±1cm',
      'M05;NoCoords;BUILDING_C;;;;;;;;;;',
    ].join('\n');

    const topoParsed = parseTopographicCsvPoints(topoCsv, state.localOrigin);
    expect(topoParsed.points).toHaveLength(3);
    expect(topoParsed.rejectedRows).toHaveLength(2);
    expect(topoParsed.points[0].vucStatus).toBe('PASS');
    expect(topoParsed.points[1].vucStatus).toBe('UNVERIFIED');
    expect(topoParsed.points[1].local.zM).toBeNull();
    expect(topoParsed.points[2].vucStatus).toBe('UNVERIFIED');
    expect(topoParsed.points[2].vucReason).toContain('faltam instrumento');

    expect(parseHvacInventoryCsv('header_only').rejectedRows).toHaveLength(1);
    const invCsv = [
      'tag,front,architecture,sector,brand,model,capacity,asset_code,power_supply,status,x_m,y_m,z_m,connections,piping,air_distribution,automation,performance',
      'EVAP-01,HVAC-01,process-refrigeration,BUILDING_A_LEVEL_01,Mipal,EV-40,40 kW,PAT-01,380V,Ativo,12,24,4.5,QGBT,DN50,Duto,Modbus,DeltaT 5C',
      'FAN-02,INVALID,INVALID,INVALID,,,,,,,-,-,abc,,,,,',
      ',HVAC-02,ventilation,BUILDING_B,,,,,,,,,,,,,,',
    ].join('\n');

    const invParsed = parseHvacInventoryCsv(invCsv);
    expect(invParsed.items).toHaveLength(2);
    expect(invParsed.rejectedRows).toHaveLength(1);
    expect(invParsed.items[0].architecture).toBe('process-refrigeration');
    expect(invParsed.items[1].frontId).toBe('HVAC-01');
    expect(invParsed.items[1].architecture).toBe('unclassified');
    expect(invParsed.items[1].positionLocal.zM).toBeNull();

    // Semicolon separator branch in HVAC CSV
    const semiCsv = 'tag;front\nEX-01;HVAC-02';
    expect(parseHvacInventoryCsv(semiCsv).items).toHaveLength(1);
  });

  it('exports valid DXF, valid IFC4, provisional 3D model, and full VUC PASS/UNVERIFIED reports', () => {
    const baseState = createInitialCd1GpaSurveyState('2026-12-16T12:00:00Z');
    const unverifiedReport = buildCd1VucEvidenceReport(baseState, '2026-12-16T12:00:00Z');
    expect(unverifiedReport.audit.overallStatus).toBe('UNVERIFIED');
    expect(unverifiedReport.audit.blockers.length).toBeGreaterThan(0);
    expect(unverifiedReport.markdownReport).toContain('127435.70');

    // Add unverified HVAC item to exercise partial branch in deliverables & blockers
    const partialState = {
      ...baseState,
      hvacItems: [buildVerifiedHvacItem({ evidenceOrigin: 'aerial-image' })],
    };
    const partialAudit = evaluateCd1SurveyVuc(partialState, '2026-12-16T12:05:00Z');
    expect(partialAudit.overallStatus).toBe('UNVERIFIED');
    expect(partialAudit.deliverables.find((d) => d.id === 'DEL-04')?.status).toBe('PROVISIONAL_READY');

    // Full PASS state across all 7 slots, all 11 geo nodes, control point PASS, and HVAC items across all fronts
    const allSlotsFiles = CD1_INITIAL_INGESTION_SLOTS.map((s) =>
      classifyCd1IngestedFile({
        filename: `${s.id}.dxf`,
        sizeBytes: 500,
        explicitSlotId: s.id,
        nowIso: '2026-12-16T12:10:00Z',
      })
    );
    let verifiedTree = baseState.geoTree;
    for (const node of verifiedTree) {
      verifiedTree = updateGeoNodeVerification(
        verifiedTree,
        node.id,
        'topographic-survey',
        `Verificado em campo ${node.id}`,
        '2026-12-16T12:10:00Z'
      );
    }
    const verifiedPoint = parseTopographicCsvPoints(
      'id,label,sector,easting_m,northing_m,elevation_m,vertical_datum,vertical_source,instrument,method,accuracy\n' +
        'M01,Marco Zero,BUILDING_A_LEVEL_00,318000,7400500,742.0,SIRGAS2000-IMBITUBA,topographic-leveling,TS07,Poligonal,±2mm',
      baseState.localOrigin
    ).points[0];

    const passState = {
      ...baseState,
      geoTree: verifiedTree,
      controlPoints: [verifiedPoint],
      ingestedFiles: allSlotsFiles,
      hvacItems: [
        buildVerifiedHvacItem({ id: 'i1', tag: 'EQP-01', frontId: 'HVAC-01', architecture: 'process-refrigeration' }),
        buildVerifiedHvacItem({ id: 'i2', tag: 'DUT-02', frontId: 'HVAC-02', architecture: 'ventilation', positionLocal: { originId: 'CD1-LOCAL-001', xM: 10, yM: 10, zM: 3, floorLabel: 'LEVEL_00' } }),
        buildVerifiedHvacItem({ id: 'i3', tag: 'PIP-03', frontId: 'HVAC-03', architecture: 'comfort-cooling' }),
        buildVerifiedHvacItem({ id: 'i4', tag: 'CTL-04', frontId: 'HVAC-04', architecture: 'exhaust' }),
      ],
    };

    const passReport = buildCd1VucEvidenceReport(passState, '2026-12-16T12:15:00Z');
    expect(passReport.audit.overallStatus).toBe('PASS');
    expect(passReport.audit.blockers).toHaveLength(0);
    expect(passReport.markdownReport).toContain('Nenhuma pendência bloqueadora');

    // DXF round-trip via parseDXF
    const dxfContent = exportCd1ProvisionalDxf({
      ...passState,
      controlPoints: [
        verifiedPoint,
        { ...verifiedPoint, id: 'M02', local: { ...verifiedPoint.local, zM: null } },
      ],
      hvacItems: [
        ...passState.hvacItems,
        buildVerifiedHvacItem({
          id: 'i5',
          tag: 'NO-Z',
          positionLocal: { originId: 'CD1-LOCAL-001', xM: 5, yM: 5, zM: null, floorLabel: 'LEVEL_00' },
        }),
      ],
    });
    const parsedDxf = parseDXF(dxfContent, 'cd1_gpa.dxf');
    expect(parsedDxf.triangleCount).toBeGreaterThan(0);

    // IFC4 round-trip via parseSTEPorIFC
    const ifcContent = exportCd1ProvisionalIfc(passState);
    expect(ifcContent).toContain('Pset_VUC_Verification');
    expect(ifcContent).toContain('IFCDUCTSEGMENT');
    expect(ifcContent).toContain('IFCPIPESEGMENT');
    expect(ifcContent).toContain('IFCSENSOR');
    expect(ifcContent).toContain('IFCUNITARYEQUIPMENT');
    const parsedIfc = parseSTEPorIFC(ifcContent, 'cd1_gpa.ifc', 'IFC');
    expect(parsedIfc.triangleCount).toBeGreaterThan(0);

    // Provisional 3D Viewport model
    const model3d = buildCd1ProvisionalViewportModel({
      ...passState,
      hvacItems: [
        passState.hvacItems[0],
        buildVerifiedHvacItem({
          id: 'i6',
          tag: 'SPLIT-01',
          architecture: 'comfort-cooling',
          positionLocal: { originId: 'CD1-LOCAL-001', xM: 20, yM: 20, zM: null, floorLabel: 'LEVEL_00' },
        }),
      ],
    });
    expect(model3d.format).toBe('IFC');
    expect(model3d.components?.length).toBe(7);
    expect(model3d.triangleCount).toBe(7 * 12);
  });

  it('persists, reloads, and resets CD1 GPA survey state in ParametrixSqliteStore', () => {
    const store = new ParametrixSqliteStore(':memory:');
    const initial = store.getCd1GpaSurvey();
    expect(initial.projectId).toBe('CD1-GPA-OSASCO');
    expect(initial.ingestedFiles).toHaveLength(0);

    const fileRec = classifyCd1IngestedFile({
      filename: 'planta_cd1.dxf',
      sizeBytes: 2048,
    });
    const saved = store.saveCd1GpaSurvey({
      ...initial,
      ingestedFiles: [fileRec],
      updatedAt: '',
    });
    expect(saved.overallStatus).toBe('UNVERIFIED');
    expect(saved.vucHash).toMatch(/^VUC-/);

    const reloaded = store.getCd1GpaSurvey();
    expect(reloaded.ingestedFiles).toHaveLength(1);
    expect(reloaded.ingestedFiles[0].filename).toBe('planta_cd1.dxf');

    const reset = store.resetCd1GpaSurvey();
    expect(reset.ingestedFiles).toHaveLength(0);
    expect(store.getCd1GpaSurvey().ingestedFiles).toHaveLength(0);
  });
});
