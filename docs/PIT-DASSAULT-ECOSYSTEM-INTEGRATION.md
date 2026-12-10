<!--
GOS3
ARQUIVO: docs/PIT-DASSAULT-ECOSYSTEM-INTEGRATION.md
RESPONSABILIDADE: arquitetura de integração CAD/CAE/CAM, PLM, materiais, manufatura e laboratórios
OWNER: parametrIX-platform (a designar)
VERSAO: 0.1.0
DATA: 2026-12-02
STATUS: PROPOSED / UNVERIFIED
GATES: G0 requisitos; G1 interfaces; G2 adaptadores; G3 validação laboratorial
CONSUMIDORES: ParametrIX, HIX, VUC, TURBIX, MEX Energia
-->
# ParametrIX — integração do ecossistema CAD/CAE/CAM, Dassault Systèmes e PIT/LEL–IPT

**Versão:** 0.1.0 · **Data:** 2026-12-02 · **Status:** proposta arquitetural<br>
**Decisão:** integrar por adaptadores e contratos neutros; não acoplar o núcleo ParametrIX a um único fornecedor.

## 1. Resumo executivo

O ParametrIX deverá conectar o ciclo de vida de engenharia digital ao ciclo de engenharia física:

1. requisitos e configuração do produto;
2. CAD paramétrico e gestão de assemblies;
3. CAE estrutural, térmico, modal, dinâmico, CFD e crashworthiness;
4. engenharia de materiais, compósitos e processos;
5. planejamento CAM, fabricação e inspeção;
6. ensaios laboratoriais, correlação modelo–teste e evidência;
7. PLM, rastreabilidade, manutenção e evolução do produto.

A Dassault Systèmes / 3DEXPERIENCE é tratada como ecossistema externo relevante de projeto, simulação, manufatura digital e PLM. O PIT/LEL–IPT é tratado como potencial ambiente de P&D, caracterização, ensaios e prototipagem. Não se presume parceria contratual, licença, API habilitada, agenda de laboratório, acesso remoto ou disponibilidade de equipamento.

## 2. Evidência de origem e limites

### 2.1 PIT — cadastro Dassault Systèmes

A página institucional fornecida pelo PO identifica a Dassault Systèmes no cadastro de empresas do PIT e descreve:
- projeto e engenharia de produtos;
- protótipos virtuais e simulação;
- fabricação digital e gestão do ciclo de vida do produto;
- visualização 3D em tempo real, Digital Twins e inteligência de informações;
- soluções 3DEXPERIENCE e atuação em engenharia, indústria, manufatura e serviços.

A página informa atualização em 29/04/2024. Isso prova o conteúdo publicado no cadastro consultado, não uma parceria específica com ParametrIX nem disponibilidade de licenças, APIs, suporte técnico ou ambiente de desenvolvimento.

Fonte: https://pitsjc.org.br/empresas/dassault-systemes/

### 2.2 PIT / LEL–IPT — material visual fornecido

As fotografias fornecidas pelo PO apresentam catálogo de tecnologias e serviços associados a estruturas, polímeros, compósitos, nanomateriais e manufatura. O conteúdo legível inclui:

**Simulação e engenharia**
- simulação computacional estrutural;
- crashworthiness e processamento;
- simulação estrutural estática e dinâmica, incluindo análise modal;
- simulação térmica;
- avaliação de desempenho de componentes;
- desenvolvimento de ensaios e inspeção dimensional por laser tracker e coordenadas 3D.

**Materiais e processos**
- laminação manual de pré-impregnados e wet lay-up;
- laminação automatizada de pré-impregnados por ATL e AFP;
- manufatura aditiva por fotopolimerização em cuba (resina);
- extrusão de dupla rosca (material informa até 1.000 rpm e 450 °C);
- RTM e injeção (material informa até 400 °C);
- infusão, pultrusão, moldagem por compressão a quente e termoformagem;
- cura em autoclave;
- FDM por pellets e filamentos;
- soldagem por fricção (FSW);
- envelhecimento acelerado por névoa salina e UV;
- conformação superplástica;
- dispersão de cargas e nanocargas por alto cisalhamento e ultrassom;
- desenvolvimento de formulações e filamentos.

**Serviços e aplicações**
- corte e usinagem de amostras;
- avaliação de rotas de manufatura;
- caracterização térmica de polímeros e compósitos;
- caracterização de nanomateriais e nanocompósitos;
- treinamento técnico;
- próteses, cadeiras de rodas, exoesqueletos e aplicações estruturais de mobilidade;
- compósitos estruturais para aplicações de mobilidade.

Os números de temperatura e rotação acima são transcritos do material visual, não limites de projeto aprovados. Precisam ser confirmados diretamente com o laboratório, incluindo unidade, equipamento, envelope de processo, materiais permitidos e calibração.

## 3. Arquitetura de integração proposta

### 3.1 Domínios e autoridade

| Domínio | Responsabilidade | Autoridade |
|---|---|---|
| ParametrIX Core | modelo neutro, geometria, requisitos, configuração, materiais e ciclo de engenharia | ParametrIX |
| Dassault Adapter | integração autorizada com 3DEXPERIENCE / CATIA / SIMULIA / DELMIA / ENOVIA conforme licenças e APIs | adaptador versionado |
| CAE Connectors | submissão, importação e normalização de casos/resultados de solvers | conector por solver |
| CAM/Manufacturing | planejamento de processo, setup, ferramentas, pós-processamento e ordens | adaptadores CAM |
| Lab Connectors | solicitação de ensaio, plano, amostra, cadeia de custódia e resultado | conector laboratorial |
| VUC | verificação independente de proveniência, integridade, critérios e evidências | VUC independente |
| HIX | orquestração de agentes, sessões e ferramentas autorizadas | HIX, sem autoaprovação |
| OIX | domínio óptico/fotônico quando houver requisito explícito | OIX |
| Responsável técnico | aprovação de engenharia, segurança, ensaio, fabricação e liberação | pessoa habilitada |

### 3.2 Princípio de interoperabilidade

O núcleo não deve exigir um único formato nativo. Adotar contratos de troca versionados e formatos neutros quando tecnicamente adequados:
- STEP AP242 para geometria e PMI quando suportados;
- STEP AP214/AP203 para compatibilidade legada;
- STL/3MF para malhas e manufatura aditiva, com limitações de PMI explicitadas;
- DXF para desenhos/perfis 2D;
- formatos de malha e resultados CAE por conector, preservando unidades, sistema de coordenadas e metadados;
- G-code apenas como artefato de pós-processador identificado e validado para máquina/controlador específicos.

Arquivos nativos 3DEXPERIENCE/CATIA e APIs proprietárias só serão manipulados por conectores autorizados, com versão, licença, escopo e direitos de uso documentados. Conversão de formato não pode ser declarada semanticamente lossless sem teste comparativo.

### 3.3 Fluxo ponta a ponta

```mermaid
flowchart LR
  REQ[Requisitos e configuração] --> CAD[ParametrIX CAD / PLM]
  CAD <--> DS[Dassault 3DEXPERIENCE Adapter]
  CAD --> CAE[CAE: estrutural, térmico, modal, CFD]
  MAT[Materiais e processos LEL/IPT] --> CAE
  CAE --> CAM[CAM e planejamento de manufatura]
  CAM --> FAB[Protótipo / fabricação]
  FAB --> LAB[LEL/IPT: ensaios e caracterização]
  LAB --> CORR[Correlação CAE x teste]
  CORR --> VUC[VUC: evidência independente]
  VUC --> HIX[HIX: orquestração governada]
  HIX --> CAD
  VUC --> REL[Relatório técnico e histórico PLM]
  REL --> APPROVE[Aprovação humana responsável]
```

## 4. Integração de materiais e processos

Criar um catálogo de materiais/processos com identificadores estáveis e versão:
- material, fornecedor, lote, ficha técnica e origem;
- matriz/reforço, fração, orientação, layup e sequência de cura;
- processo, equipamento, envelope, parâmetros e tolerâncias;
- corpos de prova, geometria, orientação e preparação;
- condição ambiental, envelhecimento e pré-condicionamento;
- método de ensaio, norma/edição, equipamento e calibração;
- resultados brutos, redução de dados, incerteza e aprovação.

Propriedades de material não podem ser inferidas apenas do nome comercial. Cada propriedade CAE deve apontar para fonte, lote, método, direção, temperatura, condição e validade. Compósitos exigem propriedades direcionais e definição de layup; isotropia não deve ser assumida.

## 5. Laboratório digital e cadeia de custódia

Cada campanha de ensaio deverá conter:
- identificador de projeto, amostra e corpo de prova;
- desenho/modelo e revisão exata;
- plano de ensaio aprovado e critérios de interrupção;
- equipamento, operador, calibração e status;
- condições ambientais e parâmetros efetivamente medidos;
- arquivos brutos imutáveis e hash;
- processamento/redução de dados versionados;
- relatório, desvios, incerteza e assinatura do responsável;
- correlação com modelo CAE e decisão de engenharia.

O conector de laboratório inicia como workflow documental/manual. Não comandará máquinas, câmaras, prensas, autoclaves ou equipamentos de ensaio sem avaliação de risco, interface autorizada, intertravamentos e aprovação formal.

## 6. Requisitos não funcionais e segurança

- RBAC por projeto, laboratório, fornecedor e classe de dado.
- Separação de dados proprietários de cliente e de datasets públicos.
- Criptografia em trânsito e repouso conforme política do deployment.
- Auditoria de leitura, exportação, alteração e aprovação.
- Versionamento imutável de modelos, malhas, decks, resultados e relatórios.
- Proveniência de ferramenta, versão, parâmetros, ambiente e executor.
- Fail-closed: ausência de metadados críticos bloqueia promoção do artefato.
- Nenhum agente libera fabricação, operação ou segurança por conta própria.
- Dados laboratoriais não podem ser compartilhados com Dassault ou terceiros sem autorização contratual.

## 7. Gates de maturidade

| Gate | Evidência mínima | Estado inicial |
|---|---|---|
| G0 — requisitos | casos de uso, owners, requisitos e interfaces aprovados | PLANNED |
| G1 — interoperabilidade | testes de round-trip, unidades, coordenadas, PMI e geometria | UNVERIFIED |
| G2 — CAE | benchmark de solver e comparação com caso de referência | UNVERIFIED |
| G3 — materiais/processos | catálogo com fontes e envelopes confirmados pelo laboratório | UNVERIFIED |
| G4 — CAM | pós-processador identificado, simulação e revisão humana | UNVERIFIED |
| G5 — laboratório | cadeia de custódia, calibração, plano e resultado real | UNVERIFIED |
| G6 — correlação | comparação CAE × ensaio, erro e incerteza | UNVERIFIED |
| G7 — liberação | revisão independente e aprovação do responsável técnico | BLOCKED |

## 8. Decisões pendentes

1. Identificar os produtos Dassault envolvidos (CATIA, SIMULIA, DELMIA, ENOVIA ou outros), versões, licenças e interfaces autorizadas.
2. Reunião PIT/LEL–IPT para confirmar capacidades atuais, equipamentos, normas, faixas, agenda, custos, confidencialidade e propriedade intelectual.
3. Definir quais solvers e formatos serão suportados primeiro.
4. Definir política de dados, exportação e segregação por cliente.
5. Selecionar demonstrador inicial (compósito estrutural, peça usinada, componente de turbina ou módulo DataIX).
6. Designar Product Owner, arquitetura, responsáveis CAE/CAM, materiais, laboratório, segurança e qualidade.

## 9. Critério de conclusão

A integração só poderá ser marcada como implementada após adaptadores reais, testes de interoperabilidade com dados autorizados, benchmark CAE, workflow laboratorial executado, evidência VUC verificável e revisão humana. Documentação, mocks, fixtures e workflow definido não equivalem a integração real.
