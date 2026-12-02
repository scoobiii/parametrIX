export type VerificationGateStatus = 'PASS' | 'FAIL' | 'UNVERIFIED';

export interface TurbomachineryOpenSourceRef {
  id: string;
  name: string;
  repoUrl: string;
  docsUrl?: string;
  paperDoiUrl?: string;
  pypiPackage?: string;
  pythonModule?: string;
  domain: string;
  badge: string;
  highlights: string[];
  scopeCaveat: string;
}

export interface GasTurbineStandardRef {
  code: string;
  application: string;
  sourceUrl: string;
  scopeSummary: string;
}

export interface GasTurbinePipelineStage {
  stage: 'HIX' | 'CAD' | 'CAE' | 'CAM' | 'TESTES' | 'VUC';
  title: string;
  toolchain: string;
  outputVerdict: string;
}

export interface GasTurbineProofMatrixRow {
  component: string;
  requiredProof: string;
  requiredFields: readonly string[];
  status: VerificationGateStatus;
}

export const TURBOMACHINERY_OPEN_SOURCE_REFS: readonly TurbomachineryOpenSourceRef[] = [
  {
    id: 'nasa-pyturbo-aero',
    name: 'NASA pyturbo-aero',
    repoUrl: 'https://github.com/nasa/pyturbo-aero',
    docsUrl: 'https://nasa.github.io/pyturbo-aero/',
    pypiPackage: 'pyturbo-aero',
    pythonModule: 'pyturbo',
    domain: 'Geometria e projeto aerodinâmico de pás 2D/3D',
    badge: 'Referência NASA',
    highlights: [
      'Pás 2D e 3D e perfis aerodinâmicos',
      'Estágios axiais e máquinas radiais + Rotor 37',
      'Exportação e integração com CAD',
    ],
    scopeCaveat:
      'A própria NASA limita o uso à exploração de projeto; não é ferramenta de projeto final certificado.',
  },
  {
    id: 'openmdao-pycycle',
    name: 'OpenMDAO pyCycle',
    repoUrl: 'https://github.com/OpenMDAO/pyCycle',
    paperDoiUrl: 'https://doi.org/10.3390/aerospace6080087',
    pypiPackage: 'om-pycycle',
    pythonModule: 'pycycle',
    domain: 'Termodinâmica e otimização multidisciplinar de ciclos (núcleo NPSS)',
    badge: 'Validação publicada',
    highlights: [
      'Compressor, câmara de combustão e turbina (equilíbrio químico Cantera)',
      'Balanço energético de ciclo Brayton / combinado',
      'Comparação publicada com NASA NPSS',
    ],
    scopeCaveat:
      'Validação científica publicada não substitui certificação industrial nem ensaios ASME/ISO em bancada.',
  },
  {
    id: 'nasa-turbo-design',
    name: 'NASA turbo-design',
    repoUrl: 'https://github.com/nasa/turbo-design',
    docsUrl: 'https://nasa.github.io/turbo-design/',
    pypiPackage: 'turbo-design',
    pythonModule: 'turbodesign',
    domain: 'Dimensionamento aerodinâmico 1D/meanline e equilíbrio radial',
    badge: 'Referência NASA',
    highlights: [
      'Equilíbrio radial e triângulos de velocidade',
      'Distribuição de velocidades inter-estágios',
      'Complementa pyturbo-aero no dimensionamento preliminar',
    ],
    scopeCaveat:
      'Ferramenta de dimensionamento aerodinâmico preliminar; requer verificação CFD, FEA e ensaio experimental.',
  },
  {
    id: 'openorion-turbodesigner',
    name: 'OpenOrion turbodesigner',
    repoUrl: 'https://github.com/OpenOrion/turbodesigner',
    domain: 'CAD paramétrico B-Rep em OpenCASCADE / CadQuery',
    badge: 'CAD paramétrico',
    highlights: [
      'Pás 3D, eixos, discos, carcaças e montagens completas',
      'Exportação STEP AP214/AP203',
      'Integração nativa com núcleo OpenCASCADE',
    ],
    scopeCaveat:
      'Limitação declarada: foco atual em compressor axial; suporte a turbina axial completa ainda precisa ser desenvolvido.',
  },
  {
    id: 'nasa-tmats',
    name: 'NASA T-MATS',
    repoUrl: 'https://github.com/nasa/T-MATS',
    domain: 'Simulação dinâmica, malhas de controle e resposta transiente',
    badge: 'Open source NASA',
    highlights: [
      'Modelagem termodinâmica dinâmica',
      'Controle de rotação, válvula de gás e proteção de sobretemperatura',
      'Simulação de componentes em tempo real',
    ],
    scopeCaveat:
      'Biblioteca de modelagem e controle; certificação de segurança requer verificação sob ISO 21789.',
  },
];

export const GAS_TURBINE_STANDARDS: readonly GasTurbineStandardRef[] = [
  {
    code: 'ISO 2314',
    application: 'Ensaios de desempenho térmico de turbinas a gás',
    sourceUrl: 'https://www.iso.org/committee/54432.html',
    scopeSummary: 'Condições padrão de referência, potência líquida e rendimento térmico.',
  },
  {
    code: 'ASME PTC 22',
    application: 'Desempenho de turbinas a gás (potência corrigida, heat rate, exaustão)',
    sourceUrl: 'https://www.asme.org/codes-standards/find-codes-standards/gas-turbines',
    scopeSummary: 'Procedimentos rigorosos de ensaio, correção barométrica e incerteza de medição.',
  },
  {
    code: 'ISO 3977',
    application: 'Aquisição, especificação técnica e aplicação de turbinas a gás',
    sourceUrl: 'https://www.iso.org/committee/54432.html',
    scopeSummary: 'Requisitos contratuais de projeto, materiais, combustível gás natural e vida útil.',
  },
  {
    code: 'ISO 21789',
    application: 'Segurança de aplicações de turbinas a gás',
    sourceUrl: 'https://www.iso.org/committee/54432.html',
    scopeSummary: 'Análise de riscos de combustível gasoso, contenção de rotor, incêndio e proteção.',
  },
  {
    code: 'ISO 11042',
    application: 'Medição e aceitação de emissões (NOx, CO) em turbinas a gás',
    sourceUrl: 'https://www.iso.org/committee/54432.html',
    scopeSummary: 'Métodos normalizados de amostragem de gases de exaustão na chaminé.',
  },
];

export const GAS_TURBINE_HIX_PIPELINE: readonly GasTurbinePipelineStage[] = [
  {
    stage: 'HIX',
    title: 'HIX — HarnessIX',
    toolchain: 'Orquestração de agentes CAD / CAE / CAM + VUC',
    outputVerdict: 'Rastreabilidade completa sem dados simulados',
  },
  {
    stage: 'CAD',
    title: 'CAD Paramétrico B-Rep',
    toolchain: 'NASA pyturbo-aero + turbo-design + OpenCASCADE',
    outputVerdict: 'Malha B-Rep/STEP verificada para compressor, combustor e turbina',
  },
  {
    stage: 'CAE',
    title: 'CAE Termodinâmico & Estrutural',
    toolchain: 'OpenMDAO pyCycle + Cantera + SU2/OpenFOAM + FEA/Fadiga',
    outputVerdict: 'Balanço de ciclo Brayton, transferência de calor e fluência',
  },
  {
    stage: 'CAM',
    title: 'CAM & Metrologia',
    toolchain: 'FreeCAD Path + CNC 5-Eixos + Inspeção dimensional GD&T',
    outputVerdict: 'Pós-processador G-Code para pás, discos e carcaça',
  },
  {
    stage: 'TESTES',
    title: 'Ensaios Normativos',
    toolchain: 'ISO 2314 + ASME PTC 22 + ISO 21789 + ISO 11042',
    outputVerdict: 'Instrumentação real de pressão, temperatura, vibração e emissões',
  },
  {
    stage: 'VUC',
    title: 'VUC — Verificação Independente',
    toolchain: 'Geometria · Física · Malha · Convergência · Ensaios · SHA-256 · Ed25519',
    outputVerdict: 'PASS / FAIL / UNVERIFIED (proibido certificar sem ensaio medido)',
  },
];

export const GAS_TURBINE_PROOF_MATRIX: readonly GasTurbineProofMatrixRow[] = [
  {
    component: 'Compressor',
    requiredProof: 'Curvas de pressão, vazão e eficiência',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Combustor',
    requiredProof: 'Combustão gás natural, estabilidade de chama e emissões (ISO 11042)',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Turbina',
    requiredProof: 'Expansão, eficiência isentrópica e perfil térmico de entrada (TIT)',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Pás',
    requiredProof: 'CFD aerodinâmico, FEA centrífugo, fadiga HCF/LCF e fluência térmica',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Rotor',
    requiredProof: 'Dinâmica rotativa, velocidades críticas, vibração e balanceamento',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Carcaça',
    requiredProof: 'Contenção de pressão, gradiente térmico e tensões em flanges',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Conjunto',
    requiredProof: 'Potência corrigida, heat rate e eficiência térmica (ISO 2314 / ASME PTC 22)',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Fabricação',
    requiredProof: 'Tolerâncias GD&T, rugosidade superficial Ra/Rz e inspeção CMM',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
  {
    component: 'Máquina completa',
    requiredProof: 'Ensaios de aceitação industrial e segurança operacional (ISO 21789)',
    requiredFields: ['entrada', 'versao_solver', 'condicoes_contorno', 'resultado', 'incerteza', 'referencia_experimental', 'assinatura_ed25519'],
    status: 'UNVERIFIED',
  },
];

export function listTurbomachineryOpenSourceStack() {
  return {
    architectureTitle: 'Turbina Industrial Ciclo Brayton a Gás Natural — ParametrIX + HIX + VUC',
    openSourceNotice:
      'Código aberto, validação científica e certificação industrial são etapas distintas: nenhum componente recebe selo PASS sem evidência experimental e assinatura VUC Ed25519.',
    references: [...TURBOMACHINERY_OPEN_SOURCE_REFS],
    standards: [...GAS_TURBINE_STANDARDS],
    pipeline: [...GAS_TURBINE_HIX_PIPELINE],
    proofMatrix: [...GAS_TURBINE_PROOF_MATRIX],
  };
}

function appendAxialRing(
  lines: string[],
  vertexOffset: { count: number },
  groupName: string,
  x0: number,
  x1: number,
  rInner0: number,
  rOuter0: number,
  rInner1: number,
  rOuter1: number,
  segments = 24
): void {
  lines.push(`g ${groupName}`);
  const start = vertexOffset.count + 1;
  for (let i = 0; i < segments; i += 1) {
    const theta = (i / segments) * Math.PI * 2;
    const c = Math.cos(theta);
    const s = Math.sin(theta);
    lines.push(`v ${x0.toFixed(3)} ${(c * rOuter0).toFixed(3)} ${(s * rOuter0).toFixed(3)}`);
    lines.push(`v ${x1.toFixed(3)} ${(c * rOuter1).toFixed(3)} ${(s * rOuter1).toFixed(3)}`);
    lines.push(`v ${x1.toFixed(3)} ${(c * rInner1).toFixed(3)} ${(s * rInner1).toFixed(3)}`);
    lines.push(`v ${x0.toFixed(3)} ${(c * rInner0).toFixed(3)} ${(s * rInner0).toFixed(3)}`);
  }
  vertexOffset.count += segments * 4;
  for (let i = 0; i < segments; i += 1) {
    const next = (i + 1) % segments;
    const a0 = start + i * 4;
    const b0 = start + next * 4;
    lines.push(`f ${a0} ${a0 + 1} ${b0 + 1} ${b0}`);
    lines.push(`f ${a0 + 3} ${b0 + 3} ${b0 + 2} ${a0 + 2}`);
    lines.push(`f ${a0} ${b0} ${b0 + 3} ${a0 + 3}`);
    lines.push(`f ${a0 + 1} ${a0 + 2} ${b0 + 2} ${b0 + 1}`);
  }
}

export function buildBraytonGasTurbineObj(): string {
  const lines: string[] = [
    '# ParametrIX Industrial Natural Gas Brayton Turbine (CAD Assembly)',
    '# Reference Ecosystem: NASA pyturbo-aero + OpenMDAO pyCycle + NASA turbo-design + OpenOrion turbodesigner',
    'o Turbina_Brayton_Gas_Natural',
  ];
  const offset = { count: 0 };

  appendAxialRing(lines, offset, 'Bellmouth_Intake', -160, -108, 32, 68, 28, 56);
  appendAxialRing(lines, offset, 'Axial_Compressor_Stages', -108, -28, 26, 54, 30, 48);
  appendAxialRing(lines, offset, 'Annular_Gas_Combustor', -28, 54, 28, 58, 28, 58);
  appendAxialRing(lines, offset, 'Power_Turbine_Stages', 54, 118, 24, 52, 22, 62);
  appendAxialRing(lines, offset, 'Exhaust_Diffuser_Cone', 118, 178, 24, 62, 18, 48);
  appendAxialRing(lines, offset, 'Rotor_Drive_Shaft', -145, 145, 4, 15, 4, 15);
  appendAxialRing(lines, offset, 'Pressure_Containment_Casing', -95, 130, 62, 68, 62, 68);

  return `${lines.join('\n')}\n`;
}
