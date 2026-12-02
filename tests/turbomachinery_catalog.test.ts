import { describe, expect, it } from 'vitest';
import {
  GAS_TURBINE_HIX_PIPELINE,
  GAS_TURBINE_PROOF_MATRIX,
  GAS_TURBINE_STANDARDS,
  TURBOMACHINERY_OPEN_SOURCE_REFS,
  buildBraytonGasTurbineObj,
  listTurbomachineryOpenSourceStack,
} from '../src/kernel/turbomachineryCatalog';
import { parseOBJ } from '../src/kernel/cadFormats';

describe('turbomachineryCatalog kernel', () => {
  it('exposes the 5 GitHub references, 5 ISO/ASME standards, HIX pipeline, and 9 UNVERIFIED proof rows', () => {
    expect(TURBOMACHINERY_OPEN_SOURCE_REFS).toHaveLength(5);
    expect(TURBOMACHINERY_OPEN_SOURCE_REFS.map((r) => r.id)).toEqual([
      'nasa-pyturbo-aero',
      'openmdao-pycycle',
      'nasa-turbo-design',
      'openorion-turbodesigner',
      'nasa-tmats',
    ]);

    expect(GAS_TURBINE_STANDARDS.map((s) => s.code)).toEqual([
      'ISO 2314',
      'ASME PTC 22',
      'ISO 3977',
      'ISO 21789',
      'ISO 11042',
    ]);

    expect(GAS_TURBINE_HIX_PIPELINE.map((st) => st.stage)).toEqual([
      'HIX',
      'CAD',
      'CAE',
      'CAM',
      'TESTES',
      'VUC',
    ]);

    expect(GAS_TURBINE_PROOF_MATRIX).toHaveLength(9);
    expect(GAS_TURBINE_PROOF_MATRIX.every((row) => row.status === 'UNVERIFIED')).toBe(true);

    const stack = listTurbomachineryOpenSourceStack();
    expect(stack.references).toHaveLength(5);
    expect(stack.standards).toHaveLength(5);
    expect(stack.proofMatrix).toHaveLength(9);
    expect(stack.openSourceNotice).toContain('PASS');
  });

  it('builds deterministic 7-module Brayton natural gas turbine OBJ mesh cleanly', () => {
    const obj = buildBraytonGasTurbineObj();
    expect(obj).toContain('o Turbina_Brayton_Gas_Natural');
    expect(obj).toContain('g Bellmouth_Intake');
    expect(obj).toContain('g Axial_Compressor_Stages');
    expect(obj).toContain('g Annular_Gas_Combustor');
    expect(obj).toContain('g Power_Turbine_Stages');
    expect(obj).toContain('g Exhaust_Diffuser_Cone');
    expect(obj).toContain('g Rotor_Drive_Shaft');
    expect(obj).toContain('g Pressure_Containment_Casing');

    const model = parseOBJ(obj, 'Turbina_Gas_Natural_Brayton_VUC.obj');
    expect(model.triangleCount).toBeGreaterThan(1000);
    expect(model.layers.length).toBeGreaterThanOrEqual(7);
  });
});
