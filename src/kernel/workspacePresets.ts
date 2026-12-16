import {
  parse3DM,
  parseDXF,
  parseIPTAsync,
  parseOBJ,
  parseSTEPAsync,
  parseSTL,
  parseSVGToCad,
} from './cadFormats';
import { convertImageToCadModel, isRasterImageFilename } from './imageToCad';
import { buildSpurGearModel } from './spurGear';
import {
  buildRhinoFrostbiteRackObj,
  buildRhinoIaeUgee1000brTurbineObj,
  buildRhinoLpbfBracketObj,
  buildRhinoRoboticGripperObj,
  buildRhinoRockShoxForkObj,
  buildRhinoSlaMicrofluidicMoldObj,
  buildRhinoSocInterposerObj,
} from './rhinoGeometryEngine';
import { buildBraytonGasTurbineObj } from './turbomachineryCatalog';
import {
  buildCd1ProvisionalViewportModel,
  createInitialCd1GpaSurveyState,
} from './cd1GpaHvacSurvey';
import type {
  ApplicationSegment,
  CadFeatureOperation,
  CamSettings,
  DisplayMode,
  FeaSettings,
  ImportedCadModel,
  MaterialFinish,
  ParametricDesignParams,
  PartEngineeringProfile,
} from '../types/cad';

export const ACCEPTED_CAD_EXTENSIONS =
  '.stl,.obj,.dxf,.3dm,.step,.stp,.ifc,.ipt,.svg,.png,.jpg,.jpeg,.webp';

/**
 * Parses any uploaded CAD or raster/vector image file into a unified 3D ImportedCadModel.
 */
export async function parseUploadedCadOrImageFile(file: File): Promise<ImportedCadModel> {
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  if (ext === 'stl') {
    return parseSTL(await file.arrayBuffer(), file.name);
  }
  if (ext === 'obj') {
    return parseOBJ(await file.text(), file.name);
  }
  if (ext === 'dxf') {
    return parseDXF(await file.text(), file.name);
  }
  if (ext === '3dm') {
    return parse3DM(await file.arrayBuffer(), file.name);
  }
  if (ext === 'step' || ext === 'stp' || ext === 'ifc') {
    return parseSTEPAsync(await file.arrayBuffer(), file.name, ext === 'ifc' ? 'IFC' : 'STEP');
  }
  if (ext === 'ipt') {
    return parseIPTAsync(await file.arrayBuffer(), file.name);
  }
  if (ext === 'svg') {
    return parseSVGToCad(await file.text(), file.name);
  }
  if (isRasterImageFilename(file.name, file.type)) {
    const { model } = await convertImageToCadModel({
      filename: file.name,
      mimeType: file.type,
      blobOrBuffer: file,
    });
    return model;
  }
  throw new Error(
    `Extensão .${ext || '?'} não suportada. Use STL, OBJ, DXF, 3DM, STEP/STP, IFC, IPT, SVG, PNG, JPG ou WEBP.`
  );
}

export interface FullWorkspacePreset {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  segment: ApplicationSegment;
  graphTemplateId: string;
  designParams: ParametricDesignParams;
  camSettings: CamSettings;
  feaSettings: FeaSettings;
  materialFinish: MaterialFinish;
  displayMode: DisplayMode;
  partProfileOverride?: Partial<PartEngineeringProfile>;
  buildImportedModel?: () => ImportedCadModel;
  initialFeatures?: CadFeatureOperation[];
  /** Exibe a máquina CNC na cena ao carregar o preset (padrão: true). */
  showMachine?: boolean;
  /** Exibe o toolpath CAM na cena ao carregar o preset (padrão: true). */
  showToolpath?: boolean;
}

const ROCKSHOX_FORK_ASSEMBLY_OBJ = buildRhinoRockShoxForkObj();

const FLANGE_CNC_DXF = [
  '0', 'SECTION', '2', 'ENTITIES',
  '0', 'CIRCLE', '8', 'PERFIL_EXTERNO', '10', '0', '20', '0', '30', '2', '40', '95',
  '0', 'CIRCLE', '8', 'FURO_CENTRAL', '10', '0', '20', '0', '30', '2', '40', '32',
  '0', 'CIRCLE', '8', 'FURACAO_M8', '10', '65', '20', '0', '30', '2', '40', '6',
  '0', 'CIRCLE', '8', 'FURACAO_M8', '10', '-65', '20', '0', '30', '2', '40', '6',
  '0', 'CIRCLE', '8', 'FURACAO_M8', '10', '0', '20', '65', '30', '2', '40', '6',
  '0', 'CIRCLE', '8', 'FURACAO_M8', '10', '0', '20', '-65', '30', '2', '40', '6',
  '0', 'ENDSEC', '0', 'EOF',
].join('\n');

export const WORKSPACE_PROJECT_PRESETS: FullWorkspacePreset[] = [
  {
    id: 'preset-dh-fork',
    title: 'RockShox BoXXer Ultimate 27.5" (Ref. GAN Controlada)',
    badge: 'ISO 4210 · Ref. GAN Controlada',
    subtitle: 'Conjunto multi-peça com 7 layers, Object Mask, FEA 5400 N, parafuso M6 e correção GAN determinística.',
    segment: 'ciclismo-mobilidade',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'shell',
      spanX: 165,
      spanY: 115,
      archHeight: 46,
      waveAmplitude: 8,
      twistDeg: 0,
      thicknessMm: 8,
      uDivisions: 32,
      vDivisions: 32,
      ribCountU: 4,
      ribCountV: 3,
      ribHeightMm: 16,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'cnc-5axis',
      strategy: 'contour',
      toolId: 'tool-ball-8',
      stepoverPct: 20,
      stepdownMm: 2.0,
      stockMarginMm: 0.15,
      safeZMm: 30,
      cutSpeedMultiplier: 1.0,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 5400,
      supportMode: 'four-corner-pins',
      loadPattern: 'torsion-tip',
      targetSafetyFactor: 2.5,
    },
    materialFinish: 'aluminum',
    displayMode: 'component-pbr',
    showMachine: false,
    showToolpath: false,
    buildImportedModel: () =>
      parseOBJ(ROCKSHOX_FORK_ASSEMBLY_OBJ, 'RockShox_BoXXer_DH.obj'),
    initialFeatures: [
      {
        id: 'feat-init-m6',
        kind: 'threaded-bolt',
        label: 'Parafuso M6×1.0 Coroa CNC',
        targetComponentId: 'COMP-4',
        point: [36, 132, 16],
        normal: [0, 0, 1],
        widthMm: 10,
        lengthMm: 10,
        diameterMm: 6,
        depthMm: 16,
        threadSpec: 'M6',
        threadPitchMm: 1.0,
        headStyle: 'allen',
        createdAt: 'Preset',
      },
    ],
  },
  {
    id: 'preset-aero-titanium',
    title: 'Pá Helicoidal Ti-6Al-4V (Aeroespacial)',
    badge: 'AS9100 · Titânio',
    subtitle: 'Preenche NURBS helicoidal, FEA 6800 N em engaste, usinagem 5-eixos e prova SCOOBIII.',
    segment: 'aeroespacial',
    graphTemplateId: 'tpl-turbine-5axis',
    designParams: {
      preset: 'impeller',
      spanX: 220,
      spanY: 130,
      archHeight: 58,
      waveAmplitude: 12,
      twistDeg: 42,
      thicknessMm: 7.5,
      uDivisions: 38,
      vDivisions: 30,
      ribCountU: 4,
      ribCountV: 3,
      ribHeightMm: 14,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'cnc-5axis',
      strategy: 'isoparm',
      toolId: 'tool-ball-8',
      stepoverPct: 18,
      stepdownMm: 1.5,
      stockMarginMm: 0.1,
      safeZMm: 28,
      cutSpeedMultiplier: 0.9,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 6800,
      supportMode: 'cantilever-u',
      loadPattern: 'torsion-tip',
      targetSafetyFactor: 2.2,
    },
    materialFinish: 'titanium',
    displayMode: 'component-pbr',
    partProfileOverride: {
      partName: 'Rotor / Pá Propulsão Ti-6Al-4V (AS9100)',
      manufacturer: 'Parametrix Aero Propulsion',
      modelCode: 'AERO-TI64-R42',
    },
  },
  {
    id: 'preset-cnc-flange',
    title: 'Flange Industrial ISO 2768 + Parafusos M8',
    badge: 'ASME Y14.5 · CNC',
    subtitle: 'Carrega flange DXF com furação M8, rasgo de chaveta paramétrico e plano CNC 3-eixos.',
    segment: 'industrial-cnc',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'cavity',
      spanX: 190,
      spanY: 190,
      archHeight: 28,
      waveAmplitude: 4,
      twistDeg: 0,
      thicknessMm: 12,
      uDivisions: 30,
      vDivisions: 30,
      ribCountU: 3,
      ribCountV: 3,
      ribHeightMm: 12,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'cnc-3axis',
      strategy: 'contour',
      toolId: 'tool-flat-12',
      stepoverPct: 28,
      stepdownMm: 3.0,
      stockMarginMm: 0.2,
      safeZMm: 25,
      cutSpeedMultiplier: 1.1,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 6500,
      supportMode: 'edge-clamped',
      loadPattern: 'center-point',
      targetSafetyFactor: 2.8,
    },
    materialFinish: 'aluminum',
    displayMode: 'component-pbr',
    buildImportedModel: () => parseDXF(FLANGE_CNC_DXF, 'flange_furo_180mm.dxf'),
    initialFeatures: [
      {
        id: 'feat-flange-slot',
        kind: 'slot-cutout',
        label: 'Rasgo Chaveta 12×28mm',
        targetComponentId: 'COMP-1',
        point: [0, 14, 24],
        normal: [0, 1, 0],
        widthMm: 12,
        lengthMm: 28,
        diameterMm: 12,
        depthMm: 8,
        slotProfile: 'rectangular',
        createdAt: 'Preset',
      },
    ],
  },
  {
    id: 'preset-gear-m2-z24',
    title: 'Engrenagem Cilíndrica M2 Z24 (ISO 53 · 7075-T6)',
    badge: 'ISO 53 · 24 dentes',
    subtitle:
      'Corpo único Ø52 mm, furo Ø12 H7 e 4 alívios Ø8 gerados por kernel de evolvente — CAM 3-eixos, FEA e exportação STEP/STL.',
    segment: 'industrial-cnc',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'cavity',
      spanX: 52,
      spanY: 52,
      archHeight: 20,
      waveAmplitude: 2,
      twistDeg: 0,
      thicknessMm: 12,
      uDivisions: 26,
      vDivisions: 26,
      ribCountU: 3,
      ribCountV: 3,
      ribHeightMm: 8,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'cnc-3axis',
      strategy: 'contour',
      toolId: 'tool-ball-4',
      stepoverPct: 30,
      stepdownMm: 1.5,
      stockMarginMm: 0.2,
      safeZMm: 20,
      cutSpeedMultiplier: 1.0,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 1200,
      supportMode: 'edge-clamped',
      loadPattern: 'center-point',
      targetSafetyFactor: 2.0,
    },
    materialFinish: 'aluminum',
    displayMode: 'component-pbr',
    partProfileOverride: {
      partName: 'Engrenagem Cilíndrica de Dentes Retos M2 Z24',
      manufacturer: 'Scoobiii / Parametrix',
      modelCode: 'PX-GEAR-M2-Z24-20PA',
    },
    showMachine: false,
    showToolpath: false,
    buildImportedModel: () => buildSpurGearModel(),
  },
  {
    id: 'preset-bim-dome',
    title: 'Cobertura Abóbada + Waffle BIM (NBR 8800)',
    badge: 'ABNT NBR · BIM',
    subtitle: 'Casca NURBS dupla curvatura com grelha IfcBeam/IfcMember, carga 9500 N e Grasshopper.',
    segment: 'arquitetura-bim',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'diagrid',
      spanX: 240,
      spanY: 165,
      archHeight: 62,
      waveAmplitude: 14,
      twistDeg: 8,
      thicknessMm: 8.5,
      uDivisions: 36,
      vDivisions: 36,
      ribCountU: 6,
      ribCountV: 5,
      ribHeightMm: 20,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'cnc-5axis',
      strategy: 'isoparm',
      toolId: 'tool-ball-8',
      stepoverPct: 24,
      stepdownMm: 2.5,
      stockMarginMm: 0.25,
      safeZMm: 30,
      cutSpeedMultiplier: 1.0,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 9500,
      supportMode: 'edge-clamped',
      loadPattern: 'uniform-pressure',
      targetSafetyFactor: 2.0,
    },
    materialFinish: 'oak',
    displayMode: 'component-pbr',
  },
  {
    id: 'preset-robot-6axis',
    title: 'Efetuador / Molde Robô KUKA 6-Eixos',
    badge: 'ISO 10218 · KRL',
    subtitle: 'Ativa grafo Grasshopper + Plugin Atrator, cinemática inversa 6-eixos e pós-proc KRL.',
    segment: 'robotica',
    graphTemplateId: 'tpl-robot-plugin',
    designParams: {
      preset: 'cavity',
      spanX: 185,
      spanY: 140,
      archHeight: 42,
      waveAmplitude: 10,
      twistDeg: 0,
      thicknessMm: 9,
      uDivisions: 34,
      vDivisions: 34,
      ribCountU: 4,
      ribCountV: 4,
      ribHeightMm: 16,
      attractorStrength: 18,
    },
    camSettings: {
      machineType: 'robot-6axis',
      strategy: 'isoparm',
      toolId: 'tool-robot-spindle',
      stepoverPct: 22,
      stepdownMm: 2.0,
      stockMarginMm: 0.2,
      safeZMm: 35,
      cutSpeedMultiplier: 1.0,
      postFormat: 'kuka-krl',
    },
    feaSettings: {
      loadNewtons: 3600,
      supportMode: 'four-corner-pins',
      loadPattern: 'center-point',
      targetSafetyFactor: 2.3,
    },
    materialFinish: 'carbon-fiber',
    displayMode: 'component-pbr',
    buildImportedModel: () =>
      parseOBJ(buildRhinoRoboticGripperObj(), 'Efetuador_KUKA_6Eixos_CFRP.obj'),
  },
  {
    id: 'preset-frostbite-rack',
    title: 'Rack #FrostbiteEngine vs @nvidia (1 MW · 800 VDC HVAC)',
    badge: '7nm CMOS · 800VDC',
    subtitle:
      'Datacenter pronto funcional com liquid cooling 800VDC (sem braço mecânico), robôs humanoides de manutenção/atualização e lâminas 7nm 500MHz.',
    segment: 'robotica',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'diagrid',
      spanX: 210,
      spanY: 135,
      archHeight: 38,
      waveAmplitude: 6,
      twistDeg: 0,
      thicknessMm: 7.5,
      uDivisions: 32,
      vDivisions: 32,
      ribCountU: 6,
      ribCountV: 4,
      ribHeightMm: 18,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'cnc-5axis',
      strategy: 'contour',
      toolId: 'tool-ball-8',
      stepoverPct: 24,
      stepdownMm: 2.0,
      stockMarginMm: 0.15,
      safeZMm: 30,
      cutSpeedMultiplier: 1.0,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 4200,
      supportMode: 'four-corner-pins',
      loadPattern: 'uniform-pressure',
      targetSafetyFactor: 2.5,
    },
    materialFinish: 'aluminum',
    displayMode: 'component-pbr',
    partProfileOverride: {
      partName: 'Rack #FrostbiteEngine 1 MW 800VDC Busbar + HVAC',
      manufacturer: 'Frostbite Interaction-Net Research (Pré-Silício GDS)',
      modelCode: 'FB-7NM-1MW-800VDC',
    },
    buildImportedModel: () =>
      parseOBJ(buildRhinoFrostbiteRackObj(), 'Rack_Frostbite_vs_Nvidia_1MW_800VDC.obj'),
  },
  {
    id: 'preset-soc-hybrid',
    title: 'SoC CPU/GPU Silício + Interposer Óptico/Híbrido',
    badge: '7nm · CPO / Laser',
    subtitle: 'Substrato chiplet silício CMOS, guia óptico WDM e inspeção laser sub-micrométrica.',
    segment: 'aeroespacial',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'cavity',
      spanX: 180,
      spanY: 180,
      archHeight: 22,
      waveAmplitude: 3,
      twistDeg: 0,
      thicknessMm: 5.5,
      uDivisions: 34,
      vDivisions: 34,
      ribCountU: 4,
      ribCountV: 4,
      ribHeightMm: 10,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'laser-cut',
      strategy: 'isoparm',
      toolId: 'tool-ball-4',
      stepoverPct: 16,
      stepdownMm: 1.0,
      stockMarginMm: 0.05,
      safeZMm: 22,
      cutSpeedMultiplier: 1.2,
      postFormat: 'laser-g',
    },
    feaSettings: {
      loadNewtons: 1800,
      supportMode: 'edge-clamped',
      loadPattern: 'uniform-pressure',
      targetSafetyFactor: 3.0,
    },
    materialFinish: 'glass',
    displayMode: 'component-pbr',
    partProfileOverride: {
      partName: 'Chiplet SoC Híbrido Silício + Óptico (CPO)',
      manufacturer: 'Parametrix Semiconductor Lab',
      modelCode: 'SOC-CPO-7NM-H',
    },
    buildImportedModel: () =>
      parseOBJ(buildRhinoSocInterposerObj(), 'Interposer_SoC_7nm_CMOS_CPO.obj'),
  },
  {
    id: 'preset-metal-powder',
    title: 'Suporte Ti-6Al-4V — Impressão Pó Metálico (LPBF)',
    badge: 'SLM / Pó Metálico',
    subtitle: 'Sinterização seletiva a laser em leito de pó metálico Ti-6Al-4V com troca de recoater e feixe 400W.',
    segment: 'aeroespacial',
    graphTemplateId: 'tpl-turbine-5axis',
    designParams: {
      preset: 'shell',
      spanX: 165,
      spanY: 120,
      archHeight: 54,
      waveAmplitude: 14,
      twistDeg: 22,
      thicknessMm: 4.8,
      uDivisions: 32,
      vDivisions: 32,
      ribCountU: 5,
      ribCountV: 4,
      ribHeightMm: 15,
      attractorStrength: 8,
    },
    camSettings: {
      machineType: 'powder-metal',
      strategy: 'isoparm',
      toolId: 'tool-ball-4',
      stepoverPct: 20,
      stepdownMm: 0.5,
      stockMarginMm: 0.1,
      safeZMm: 24,
      cutSpeedMultiplier: 1.0,
      postFormat: 'slm-powder',
    },
    feaSettings: {
      loadNewtons: 5200,
      supportMode: 'four-corner-pins',
      loadPattern: 'center-point',
      targetSafetyFactor: 2.4,
    },
    materialFinish: 'titanium',
    displayMode: 'component-pbr',
    buildImportedModel: () =>
      parseOBJ(buildRhinoLpbfBracketObj(), 'Suporte_LPBF_Ti6Al4V_Lattice.obj'),
  },
  {
    id: 'preset-resin-sla',
    title: 'Molde Óptico / Microfluídico — Resina UV (SLA)',
    badge: 'SLA · Resina 405nm',
    subtitle: 'Fotopolimerização em cuba de resina engenharia UV 405 nm com trajeto contínuo visível.',
    segment: 'medico',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'cavity',
      spanX: 145,
      spanY: 125,
      archHeight: 36,
      waveAmplitude: 9,
      twistDeg: 10,
      thicknessMm: 3.5,
      uDivisions: 36,
      vDivisions: 36,
      ribCountU: 3,
      ribCountV: 3,
      ribHeightMm: 9,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'resin-sla',
      strategy: 'contour',
      toolId: 'tool-ball-4',
      stepoverPct: 18,
      stepdownMm: 0.4,
      stockMarginMm: 0.05,
      safeZMm: 20,
      cutSpeedMultiplier: 1.1,
      postFormat: 'sla-resin',
    },
    feaSettings: {
      loadNewtons: 1200,
      supportMode: 'edge-clamped',
      loadPattern: 'uniform-pressure',
      targetSafetyFactor: 2.2,
    },
    materialFinish: 'glass',
    displayMode: 'component-pbr',
    buildImportedModel: () =>
      parseOBJ(buildRhinoSlaMicrofluidicMoldObj(), 'Molde_Microfluidico_SLA_405nm.obj'),
  },
  {
    id: 'preset-iae-ugee1000br',
    title: 'Turbina Nacional IAE UGEE1000BR a Etanol (7 Módulos)',
    badge: 'AS9100 · Turbomáquina Etanol',
    subtitle: 'Conjunto propulsivo aeronáutico nacional IAE UGEE1000BR em 7 subconjuntos modulares para entrega em lote Prevayler/VUC.',
    segment: 'aeroespacial',
    graphTemplateId: 'tpl-turbine-5axis',
    designParams: {
      preset: 'impeller',
      spanX: 295,
      spanY: 124,
      archHeight: 62,
      waveAmplitude: 14,
      twistDeg: 38,
      thicknessMm: 7.5,
      uDivisions: 36,
      vDivisions: 36,
      ribCountU: 7,
      ribCountV: 5,
      ribHeightMm: 18,
      attractorStrength: 10,
    },
    camSettings: {
      machineType: 'cnc-5axis',
      strategy: 'isoparm',
      toolId: 'tool-ball-4',
      stepoverPct: 14,
      stepdownMm: 0.8,
      stockMarginMm: 0.12,
      safeZMm: 30,
      cutSpeedMultiplier: 1.0,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 8400,
      supportMode: 'cantilever-u',
      loadPattern: 'center-point',
      targetSafetyFactor: 2.3,
    },
    materialFinish: 'titanium',
    displayMode: 'component-pbr',
    partProfileOverride: {
      partName: 'Turbina IAE UGEE1000BR Ciclo Etanol (7 Módulos)',
      manufacturer: 'IAE / Referência Industrial Aeroespacial BR',
      modelCode: 'IAE-UGEE1000BR-ETANOL',
    },
    buildImportedModel: () =>
      parseOBJ(buildRhinoIaeUgee1000brTurbineObj(), 'IAE_UGEE1000BR_Turbina_Etanol.obj'),
  },
  {
    id: 'preset-brayton-gas-turbine',
    title: 'Turbina a Gás Natural (Ciclo Brayton · NASA pyTurbo + pyCycle)',
    badge: 'ISO 2314 · ASME PTC 22',
    subtitle: 'Arquitetura open source de turbomáquina a gás natural integrando pyCycle, pyturbo-aero, turbo-design, OpenOrion e matriz de provas VUC (status UNVERIFIED até ensaio).',
    segment: 'aeroespacial',
    graphTemplateId: 'tpl-turbine-5axis',
    designParams: {
      preset: 'impeller',
      spanX: 338,
      spanY: 136,
      archHeight: 68,
      waveAmplitude: 16,
      twistDeg: 40,
      thicknessMm: 8,
      uDivisions: 38,
      vDivisions: 38,
      ribCountU: 7,
      ribCountV: 5,
      ribHeightMm: 18,
      attractorStrength: 12,
    },
    camSettings: {
      machineType: 'cnc-5axis',
      strategy: 'isoparm',
      toolId: 'tool-ball-4',
      stepoverPct: 14,
      stepdownMm: 0.8,
      stockMarginMm: 0.12,
      safeZMm: 32,
      cutSpeedMultiplier: 1.0,
      postFormat: 'fanuc-nc',
    },
    feaSettings: {
      loadNewtons: 11200,
      supportMode: 'cantilever-u',
      loadPattern: 'center-point',
      targetSafetyFactor: 2.5,
    },
    materialFinish: 'titanium',
    displayMode: 'component-pbr',
    partProfileOverride: {
      partName: 'Turbina Industrial Ciclo Brayton a Gás Natural',
      manufacturer: 'ParametrIX + OpenMDAO pyCycle / NASA pyTurbo Ref.',
      modelCode: 'GT-BRAYTON-NG-VUC',
    },
    buildImportedModel: () =>
      parseOBJ(buildBraytonGasTurbineObj(), 'Turbina_Gas_Natural_Brayton_VUC.obj'),
  },
  {
    id: 'preset-cd1-gpa-osasco',
    title: 'CD1 — GPA Osasco (Levantamento CAD / HVAC · SIRGAS 2000)',
    badge: 'SIRGAS 2000 · NBR 16401 · VUC',
    subtitle:
      'Complexo logístico GPA na Via Anhanguera km 17,8 (127.435,70 m² doc. · Blocos A/B/C e Apoio). Implantação CD1-GEO, 5 frentes HVAC e protocolo de campo (UNVERIFIED até evidência real).',
    segment: 'arquitetura-bim',
    graphTemplateId: 'tpl-bim-shell',
    designParams: {
      preset: 'diagrid',
      spanX: 260,
      spanY: 160,
      archHeight: 16,
      waveAmplitude: 0,
      twistDeg: 0,
      thicknessMm: 10,
      uDivisions: 24,
      vDivisions: 24,
      ribCountU: 6,
      ribCountV: 4,
      ribHeightMm: 12,
      attractorStrength: 0,
    },
    camSettings: {
      machineType: 'manual',
      strategy: 'isoparm',
      toolId: 'tool-ball-8',
      stepoverPct: 30,
      stepdownMm: 2.0,
      stockMarginMm: 0.25,
      safeZMm: 30,
      cutSpeedMultiplier: 1.0,
      postFormat: 'manual-sheet',
    },
    feaSettings: {
      loadNewtons: 5000,
      supportMode: 'four-corner-pins',
      loadPattern: 'uniform-pressure',
      targetSafetyFactor: 2.0,
    },
    materialFinish: 'matte-plastic',
    displayMode: 'component-pbr',
    showMachine: false,
    showToolpath: false,
    partProfileOverride: {
      partName: 'CD1 — GPA Osasco (Implantação Provisória CAD/HVAC · UNVERIFIED)',
      manufacturer: 'GPA — Via Anhanguera km 17,8, Osasco–SP',
      modelCode: 'CD1-LOCAL-001',
    },
    buildImportedModel: () =>
      buildCd1ProvisionalViewportModel(
        createInitialCd1GpaSurveyState('2026-12-16T00:00:00.000Z')
      ),
  },
];
