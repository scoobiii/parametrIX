<!--
GOS3
ARQUIVO: docs/roadmap/PDX-025-to-039-turbine-dataix-lab-backlog.md
RESPONSABILIDADE: backlog ParametrIX para turbina, TIAC, chiller, data center e laboratórios
OWNER: ParametrIX Product / Engineering PMO (a designar)
VERSAO: 1.0.0-draft
DATA: 2026-12-02
STATUS: PLANNED / UNVERIFIED
GATES: G0 requisitos; G1 interface; G2 projeto; G3 ensaio; G4 correlação; G5 liberação
CONSUMIDORES: ParametrIX, TURBIX, HIX, VUC, MEX Energia
-->
# ParametrIX — backlog integrado de engenharia física e infraestrutura computacional

**Data:** 2026-12-02 · **Versão:** 1.0.0-draft · **Status:** PLANNED<br>
Este backlog complementa PDX-001…024. Os IDs abaixo são itens de backlog, não PRs abertos.

## Objetivo

Estender o contrato neutro do ParametrIX para gerir requisitos, modelos, análises, processos, ensaios, instrumentação e evidências dos demonstradores MEX: turbina a etanol UGEE1000BR, TIAC, chiller de absorção e DataIX Cloud.

## Novos itens

| ID | Prioridade | Item | Artefato obrigatório | Aceite |
|---|---|---|---|---|
| PDX-025 | P0 | Requisitos e configuração UGEE1000BR | URS, datasheet, interfaces, revisões e limites | dados controlados pelo fabricante |
| PDX-026 | P0 | Câmara climática / admissão de turbina | requisitos, envelope, instrumentação, HAZID/HAZOP | revisão de fabricante e RT antes de ensaio |
| PDX-027 | P1 | CAE térmico e CFD da câmara/admissão | malha, BCs, convergência, perda de carga e incerteza | benchmark/validação independente |
| PDX-028 | P0 | Modelo de ensaios ambientais 45/50 °C | matriz, tolerâncias, estabilidade, repetibilidade | limites confirmados pelo fabricante |
| PDX-029 | P0 | TIAC — arquitetura e seleção tecnológica | trade study evaporativo, mecânico, térmico e híbrido | balanço líquido e consumo parasita |
| PDX-030 | P1 | Adaptador de telemetria TURBIX/TIAC | tags, unidades, timestamp, qualidade e alarmes | dados reais assinados/rastreáveis |
| PDX-031 | P0 | Chiller de absorção | requisitos, par de trabalho, balanço e interfaces | dados Broad e RT aprovados |
| PDX-032 | P1 | Industrialização 4.0 do chiller | CAD/CAE/CAM, BOM, roteiro, controle e rastreabilidade | protótipo e FAT |
| PDX-033 | P0 | DataIX standards & Tier matrix | ASHRAE/IEEE/Uptime applicability matrix | edição/status e requisito verificados |
| PDX-034 | P1 | Green500/TOP500 benchmark package | workload, ferramenta, potência e fronteira medida | benchmark repetível e metodologia declarada |
| PDX-035 | P1 | Lab connector PIT/LEL–IPT | catálogo equipamento/processo, plano e cadeia de custódia | confirmação escrita e campanha rastreável |
| PDX-036 | P1 | CAE × ensaio correlation | dataset, métricas de erro, incerteza e relatório | critérios definidos antes do teste |
| PDX-037 | P1 | Materiais e processos especiais | ficha material, lote, orientação, cura e inspeção | origem e envelope do laboratório confirmados |
| PDX-038 | P2 | Digital thread do demonstrador | requisito → CAD → CAE → CAM → fabricação → ensaio | rastreabilidade ponta a ponta |
| PDX-039 | P2 | DataIX thermal/energy twin | potência, temperaturas, vazões, energia e alarmes | reconciliação com medidores calibrados |

## Sprints sugeridos

| Sprint | Escopo | Saída |
|---|---|---|
| S6 | PDX-025, 026, 028, 033 | requisitos e matrizes de ensaio / Tier |
| S7 | PDX-027, 029, 030 | CFD, TIAC trade study e telemetria |
| S8 | PDX-031, 032 | chiller e industrialização digital |
| S9 | PDX-034, 035, 036, 037 | benchmark, laboratório e correlação |
| S10 | PDX-038, 039 | digital thread e gêmeo energético/térmico |

## Requisitos de integração no ParametrIX

- Cada requisito tem ID, fonte, revisão, unidade, tolerância, responsável e método de verificação.
- Cada geometria CAD preserva unidade, sistema de coordenadas, configuração e proveniência.
- Cada caso CAE registra solver, versão, malha, condições de contorno, convergência e incerteza.
- Cada processo CAM registra máquina, controlador, ferramenta, setup e revisão de pós-processador.
- Cada material registra fabricante, lote, condição, orientação, tratamento e propriedades com fonte.
- Cada ensaio registra amostra, operador, equipamento, calibração, ambiente, procedimento e dados brutos.
- Cada artefato recebe hash, timestamp, versão e estado VUC.
- Nenhum mock pode ser aceito como integração real.
- HIX orquestra tarefas; VUC verifica evidência; responsável técnico aprova segurança e liberação.

## Regras técnicas transversais

1. 45 °C e 50 °C são pontos de ensaio propostos, não limites operacionais confirmados da UGEE1000BR.
2. Câmara climática, plenum de admissão e TIAC devem ter fronteiras de sistema separadas e interfaces definidas.
3. Não operar turbina em câmara confinada improvisada; projeto de ensaio requer análise de risco e aprovação do fabricante.
4. O ganho TIAC deve ser líquido de energia parasita, água, perdas e impacto na rejeição térmica.
5. O calor do escape não pode ser contabilizado duas vezes entre chiller, TIAC e outros consumidores.
6. ASHRAE, IEEE, Uptime Tier e Green500 são referências de natureza distinta; não constituem um único selo.
7. Green500/TOP500 medem desempenho HPC e eficiência computacional, não disponibilidade Tier de data center.
8. Acesso PIT, licenças Dassault, equipamentos e disponibilidade de parceiros permanecem UNVERIFIED até confirmação formal.

## Definition of Ready

- requisitos e sistema sob estudo delimitados;
- dados e interfaces identificados;
- proprietário do requisito e aprovador definidos;
- norma/edição e critério mensurável registrados;
- riscos e dependências levantados;
- plano de verificação e evidência definidos.

## Definition of Done

- GOS3 no artefato;
- revisão técnica registrada;
- testes e evidências versionados;
- hashes e proveniência verificáveis;
- CI aplicável executado e resultado reportado;
- limitações e riscos documentados;
- aprovação humana quando envolver segurança ou liberação física.

## Referências externas iniciais

- AERO CONCEPTS UGEE1000BR: https://www.aeroconcepts.com.br/produtos/energia/ugee1000br
- PIT SJC Programas: https://pitsjc.org.br/programas/
- ASHRAE standards and guidelines: https://www.ashrae.org/technical-resources/standards-and-guidelines
- IEEE P4200: https://sagroups.ieee.org/p4200/
- Uptime Institute Tier: https://uptimeinstitute.com/tier-certification/
- TOP500 / Green500: https://www.top500.org/lists/green500/

## Status e próximo gate

G0 permanece BLOCKED até confirmação do fabricante, dados de projeto, norma aplicável, responsáveis técnicos e aprovação do Product Owner. A publicação deste backlog não constitui autorização de ensaio, fabricação ou operação.
