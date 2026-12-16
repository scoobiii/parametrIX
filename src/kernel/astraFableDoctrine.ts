export interface AstraFableDesignBrief {
  name: string;
  objective: string;
  requiredOutputs: readonly string[];
  qualityLoop: readonly string[];
  vucRule: string;
}

/**
 * Playbook local inspirado em padrões de trabalho de agentes de engenharia:
 * decompor, explorar alternativas, criticar, verificar e só então publicar.
 * Não afirma ser o runtime proprietário Astra ou Fable.
 */
export const ASTRA_FABLE_DESIGN_BRIEF: AstraFableDesignBrief = {
  name: 'Astra/Fable Engineering Loop',
  objective: 'Transformar uma intenção vaga em um projeto paramétrico explicável, testável e fabricável quando houver evidência real.',
  requiredOutputs: [
    'brief de requisitos e restrições',
    'duas ou mais alternativas de geometria/processo',
    'trade-off de massa, rigidez, custo, risco e fabricação',
    'modelo CAD/CAE/CAM rastreável',
    'dossiê de verificação com pendências explícitas',
  ],
  qualityLoop: [
    'entender objetivo, contexto e critérios de sucesso',
    'gerar alternativas variadas, não apenas repetir o preset',
    'criticar colisões, tolerâncias, norma, processo e dados ausentes',
    'executar métricas determinísticas e ferramentas MCP reais',
    'iterar a melhor alternativa e explicar o que mudou',
    'publicar somente com estado VUC PASS, UNVERIFIED, BLOCKED ou FAIL honesto',
  ],
  vucRule: 'Nenhum render bonito, estimativa analítica ou texto de agente pode virar PASS de fabricação sem evidência correspondente.',
};

export function buildAstraFableAgentInstruction(projectGoal: string): string {
  return [
    'Você opera segundo o Astra/Fable Engineering Loop local; não alegue ser Astra ou Fable proprietário.',
    `Objetivo do projeto: ${projectGoal.trim() || 'não informado; peça requisitos antes de fabricar'}`,
    `Entregáveis: ${ASTRA_FABLE_DESIGN_BRIEF.requiredOutputs.join('; ')}.`,
    `Loop obrigatório: ${ASTRA_FABLE_DESIGN_BRIEF.qualityLoop.join(' -> ')}.`,
    ASTRA_FABLE_DESIGN_BRIEF.vucRule,
  ].join('\n');
}
