import { describe, expect, it } from 'vitest';
import {
  LIBRARY_CATEGORIES,
  LIBRARY_CATALOG_ITEMS,
  buildUnifiedParametrixLibrary,
  filterLibraryItems,
  filterUnifiedParametrixLibrary,
  listLibraryCategoriesWithBest,
  resolveLibraryPreset,
} from '../src/kernel/libraryCatalog';

describe('libraryCatalog', () => {
  it('groups every category with an explicit best example at top', () => {
    const groups = listLibraryCategoriesWithBest();
    expect(groups.length).toBe(LIBRARY_CATEGORIES.length);
    for (const g of groups) {
      expect(g.bestItem).toBeDefined();
      expect(g.bestItem.isCategoryBest).toBe(true);
      expect(g.items[0].id).toBe(g.bestItem.id);
      expect(g.items.every((it) => it.categoryId === g.category.id)).toBe(true);
      expect(g.category.defaultCatalogQuery.length).toBeGreaterThan(2);
    }
  });

  it('marks RockShox BoXXer Ultimate 27.5 as controlled deterministic GAN reference', () => {
    const boxxer = LIBRARY_CATALOG_ITEMS.find((it) => it.presetId === 'preset-dh-fork');
    expect(boxxer).toBeDefined();
    expect(boxxer?.isDeterministicGanReference).toBe(true);
    expect(boxxer?.ganReferenceCode).toBe('GAN-REF-BOXXER-275');
    expect(boxxer?.catalogSearchTags.length).toBeGreaterThan(3);
  });

  it('discloses geometry provenance and conceptual evidence level for all 13 presets', () => {
    expect(LIBRARY_CATALOG_ITEMS).toHaveLength(13);
    for (const item of LIBRARY_CATALOG_ITEMS) {
      expect(item.geometryEvidence.sourceLabel.length).toBeGreaterThan(5);
      expect(item.geometryEvidence.evidenceNote.length).toBeGreaterThan(20);
      expect(item.geometryEvidence.maturity).toBe('conceptual-demo');
      expect(item.geometryEvidence.claimsVerifiedSolid).toBe(false);
    }
    expect(LIBRARY_CATALOG_ITEMS.filter((item) => item.geometryEvidence.source === 'parametric-nurbs-surface')).toHaveLength(2);
    expect(LIBRARY_CATALOG_ITEMS.filter((item) => item.geometryEvidence.source === 'synthetic-dxf-fixture')).toHaveLength(1);
  });

  it('filters by category and text query natively', () => {
    const allItems = filterLibraryItems('all', '');
    expect(allItems.length).toBe(LIBRARY_CATALOG_ITEMS.length);

    const aeroItems = filterLibraryItems('aeroespacial', '');
    expect(aeroItems.length).toBe(3);
    expect(aeroItems.some((a) => a.presetId === 'preset-aero-titanium')).toBe(true);
    expect(aeroItems.some((a) => a.presetId === 'preset-iae-ugee1000br')).toBe(true);
    expect(aeroItems.some((a) => a.presetId === 'preset-brayton-gas-turbine')).toBe(true);

    const cd1Items = filterLibraryItems('arquitetura-bim', 'cd1');
    expect(cd1Items.length).toBe(1);
    expect(cd1Items[0].presetId).toBe('preset-cd1-gpa-osasco');

    const gearMatch = filterLibraryItems('industrial-cnc', 'evolvente');
    expect(gearMatch.length).toBe(1);
    expect(gearMatch[0].presetId).toBe('preset-gear-m2-z24');

    const emptyMatch = filterLibraryItems('robotica', 'inexistente-xyz');
    expect(emptyMatch).toEqual([]);
  });

  it('resolves full presets by library id, preset id, or returns undefined', () => {
    const byLibId = resolveLibraryPreset('lib-preset-dh-fork');
    expect(byLibId?.id).toBe('preset-dh-fork');

    const byCd1LibId = resolveLibraryPreset('lib-preset-cd1-gpa-osasco');
    expect(byCd1LibId?.id).toBe('preset-cd1-gpa-osasco');

    const byPresetId = resolveLibraryPreset('preset-gear-m2-z24');
    expect(byPresetId?.id).toBe('preset-gear-m2-z24');

    expect(resolveLibraryPreset('preset-does-not-exist')).toBeUndefined();
  });

  it('unifies all presets, saved projects, and CD1 into Biblioteca ParametrIX with VUC proof', () => {
    const defaultSnap = buildUnifiedParametrixLibrary();
    expect(defaultSnap.libraryName).toBe('Biblioteca ParametrIX');
    expect(defaultSnap.presetsCount).toBe(13);
    expect(defaultSnap.savedProjectsCount).toBe(0);
    expect(defaultSnap.hasCd1Library).toBe(true);
    expect(defaultSnap.vucProof.vucHash).toMatch(/^VUC-[A-F0-9]{16,}$/i);

    const cd1Default = defaultSnap.entries.find((e) => e.origin === 'cd1-field-library');
    expect(cd1Default?.verificationStatus).toBe('UNVERIFIED');
    expect(cd1Default?.mcpTools).toContain('cd1_qfield_ingest_geojson');

    const passSnap = buildUnifiedParametrixLibrary({
      cd1Summary: {
        surveyStatus: 'PASS',
        visionStatus: 'PASS',
        sectorsCount: 5,
        photosCount: 12,
        visionObjectsCount: 24,
        qfieldBatchesCount: 2,
        vucHash: 'CD1PASS1234567890',
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
      savedProjects: [
        {
          id: 'p-1',
          name: 'Duto Bloco C CD1',
          presetId: 'preset-cd1-gpa-osasco',
          segment: 'architecture',
          vucHash: 'VUC11112222',
          updatedAt: '2026-12-16T12:00:00.000Z',
          storage: 'firestore',
        },
        {
          id: 'p-2',
          name: 'Suporte Custom Local',
          segment: 'aerospace',
          storage: 'local',
        },
        {
          id: 'p-3',
          name: 'Peca Sem Segmento SQLite',
        },
      ],
    });
    expect(passSnap.totalEntries).toBe(16);
    expect(passSnap.savedProjectsCount).toBe(3);
    const cd1Pass = passSnap.entries.find((e) => e.origin === 'cd1-field-library');
    expect(cd1Pass?.verificationStatus).toBe('PASS');
    expect(cd1Pass?.summary).toContain('Lotes QField: 2');

    const failSnap = buildUnifiedParametrixLibrary({
      cd1Summary: {
        surveyStatus: 'UNVERIFIED',
        visionStatus: 'FAIL',
        sectorsCount: 5,
        photosCount: 1,
        visionObjectsCount: 1,
        qfieldBatchesCount: 0,
        vucHash: 'CD1FAIL1234567890',
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
    });
    expect(failSnap.entries.find((e) => e.origin === 'cd1-field-library')?.verificationStatus).toBe('FAIL');

    const unverifiedSnap = buildUnifiedParametrixLibrary({
      cd1Summary: {
        surveyStatus: 'PASS',
        visionStatus: 'UNVERIFIED',
        sectorsCount: 5,
        photosCount: 0,
        visionObjectsCount: 0,
        qfieldBatchesCount: 0,
        vucHash: 'CD1UNV1234567890',
        updatedAt: '2026-12-16T12:00:00.000Z',
      },
    });
    expect(unverifiedSnap.entries.find((e) => e.origin === 'cd1-field-library')?.verificationStatus).toBe('UNVERIFIED');

    expect(filterUnifiedParametrixLibrary(passSnap.entries)).toHaveLength(16);
    expect(filterUnifiedParametrixLibrary(passSnap.entries, { origin: 'cd1-field-library' })).toHaveLength(1);
    expect(filterUnifiedParametrixLibrary(passSnap.entries, { origin: 'saved-project' })).toHaveLength(3);
    expect(
      filterUnifiedParametrixLibrary(passSnap.entries, {
        origin: 'saved-project',
        categoryId: 'aeroespacial',
        query: 'local',
      })
    ).toHaveLength(1);
    expect(filterUnifiedParametrixLibrary(passSnap.entries, { query: 'nao-existe-999' })).toHaveLength(0);
  });
});
