<!--
GOS3
ARQUIVO: docs/HIX-ENGINE-CERTIFICATION-AND-DETERMINISTIC-REQUEST.md
RESPONSABILIDADE: contrato determinístico HIX e certificação runtime de engines CAD/CAE/CAM
OWNER: parametrIX-platform (a designar)
VERSAO: 1.0.0
DATA: 2026-12-02
STATUS: SPECIFICATION / NOT IMPLEMENTED
GATES: schema; probes; execução; benchmark; VUC; aprovação humana
CONSUMIDORES: HIX, ParametrIX, VUC, Qwen 0.5B/7B, CI
-->
# HIX — Certificação determinística de engines e contrato de solicitação

**Versão:** 1.0.0 · **Data:** 2026-12-02<br>
**Estado:** especificação proposta. Este documento não certifica engines instalados nem declara execução de testes.

## 1. Objetivo

Definir uma única forma, independente do tamanho do modelo, para solicitar ao HIX:
1. inventário dos engines necessários para um perfil;
2. detecção local de instalação e versão;
3. prova de conectividade por adapter;
4. execução de casos reais, sem mocks;
5. comparação com benchmark e tolerância versionados;
6. geração de evidência VUC;
7. decisão de gate calculada pelo runtime.

Qwen 0.5B e Qwen 7B recebem o mesmo contrato, schemas, allowlist e regras de bloqueio. O modelo não pode fabricar resultados nem promover estados.

## 2. Semântica de certificação

A certificação é por engine + versão + plataforma + adapter + perfil de uso, nunca pelo nome de um pacote isolado.

| Estado | Condição verificável | Pode avançar? |
|---|---|---|
| NOT_REQUIRED | engine fora do perfil, com justificativa | Sim, nesse perfil |
| MISSING | binário/biblioteca ausente | Não |
| INSTALLED | binário encontrado e versão capturada | Não |
| CONNECTED | adapter real executou handshake e consultou capabilities | Não |
| EXECUTED | fixture real executada; exit code, log e artefato preservados | Não |
| BENCHMARKED | resultado comparado com referência e tolerância aprovadas | Não |
| CERTIFIED | gates técnicos passaram e evidência VUC é válida | Sim, apenas no escopo certificado |
| UNVERIFIED | evidência insuficiente, inválida ou não reproduzível | Não |
| FAILED | teste ou benchmark falhou | Não |
| BLOCKED | dependência, licença, hardware, aprovação ou dado ausente | Não |

Regra fail-closed: ausência de evidência nunca equivale a PASS. CERTIFIED não significa certificação normativa, acreditação de laboratório, homologação de máquina ou aprovação de segurança do produto. A liberação física continua com responsável técnico habilitado.

## 3. Matriz mínima por domínio

### CAD
- Kernel geométrico B-Rep (ex.: Open CASCADE) e adapter CAD.
- Importação/exportação STEP AP242; AP214/AP203 apenas quando aceitos.
- Round-trip comparando unidades, coordenadas, corpos, topologia, propriedades e PMI quando aplicável.
- Fixtures positivas/negativas e geometria de referência com hash.

### CAE
- Gerador de malha (ex.: Gmsh) separado do solver.
- Solver estrutural real (ex.: CalculiX ou Code_Aster), com versão/build identificados.
- Materiais, unidades, condições de contorno, contatos e cargas versionados.
- Benchmarks independentes para estática, contato/não linearidade, modal e fadiga conforme perfil.
- Convergência de malha e comparação com referência independente.
- Resultado heurístico, fórmula isolada ou malha visual não certifica solver FEM.

### CAM
- Planejador, pós-processador, máquina e controlador identificados.
- Stock, fixture, ferramenta, origem, envelope e cinemática definidos.
- Simulação de percurso e detecção de colisões.
- Verificação de limites, spindle/feed, troca de ferramenta e sintaxe do controlador.
- G-code validado em simulador e revisado por pessoa habilitada; nunca executar automaticamente na máquina.

### Materiais, metrologia e acabamento
- Propriedades ligadas à fonte, lote, tratamento, orientação, temperatura e incerteza.
- Metrologia exige instrumento, certificado de calibração, operador, método e incerteza.
- Colorimetria é gate de aparência/acabamento; não substitui propriedades mecânicas.

## 4. Registry runtime obrigatório

O HIX mantém registry versionado por plataforma. Cada engine deve declarar:
- engine_id, domínio, finalidade e criticidade;
- probe permitido, sem shell arbitrário;
- versão esperada/faixa aceita e versão observada;
- adapter_id e versão;
- capabilities anunciadas e efetivamente testadas;
- fixture/benchmark IDs e hashes;
- status, timestamp UTC, duração e exit code;
- logs, relatórios e artefatos com SHA-256;
- licença/limitação e dependências externas;
- validade/expiração da certificação;
- aprovador humano, quando requerido.

Não inferir presença por README, package.json, dependência npm, workflow ou documentação. Pacote instalado não prova adapter conectado; adapter conectado não prova cálculo correto.

## 5. Contrato determinístico de solicitação

O usuário envia intenção curta; o Harness converte-a em objeto validado antes de chamar ferramentas. Exemplo canônico:

    {
      "contract": "hix.engine-certification.request.v1",
      "request_id": "SUSP-37.5-CERT-001",
      "action": "certify_profile",
      "project": {
        "id": "SUSP-37.5-TORNADO-BOXXER",
        "revision": "A",
        "repository": "scoobiii/parametrIX"
      },
      "profile": "motorcycle-triple-clamp-cad-cae-cam",
      "domains": ["CAD", "CAE", "CAM", "MATERIALS", "METROLOGY", "EVIDENCE"],
      "target_platform": {"os": "debian", "architecture": "aarch64"},
      "model": {"family": "qwen", "size": "0.5b", "role": "planner_only"},
      "policy": {
        "temperature": 0,
        "tool_allowlist_only": true,
        "no_mock_evidence": true,
        "no_shell_arbitrary": true,
        "fail_closed": true,
        "human_approval_required_for_release": true
      },
      "deliverables": [
        "engine_inventory.json",
        "probe_report.json",
        "benchmark_report.json",
        "vuc_evidence.json",
        "gate_report.md"
      ]
    }

Plataforma e modelo acima são exemplos. O Harness deve preenchê-los com detecção real, nunca presumir Debian, arquitetura ou modelo.

### Resposta obrigatória do Harness

JSON validado por schema versionado, mais relatório humano. Campos mínimos:
- request_id, contract, environment_fingerprint, started_at, finished_at;
- engines[]: engine_id, required, detected_version, adapter_version, status, probe_exit_code, benchmark_id, benchmark_result, evidence_sha256[];
- gates[]: gate_id, status, blocking_reasons[];
- overall_status: estado definido na seção 2;
- human_approval: REQUIRED | APPROVED | REJECTED | NOT_APPLICABLE;
- claims[]: cada afirmação ligada a evidence_id e origem.

Parser/schema rejeita campos ausentes, estados desconhecidos, hashes malformados e evidências sem artefato. Texto livre do LLM não substitui campos obrigatórios.

## 6. Núcleo de instrução do agente HIX

Usar o mesmo núcleo para Qwen 0.5B e 7B:

    Você é o planejador HIX, não é solver CAD/CAE/CAM e não é autoridade de certificação.
    Obedeça exclusivamente ao contrato hix.engine-certification.request.v1.
    Não invente engines, versões, capacidades, logs, benchmarks, hashes ou resultados.
    Não execute comandos arbitrários. Use somente tools da allowlist.
    Para cada engine requerido, obtenha prova separada de INSTALLED, CONNECTED, EXECUTED e BENCHMARKED.
    Se uma prova faltar, retorne MISSING, UNVERIFIED ou BLOCKED; nunca PASS por inferência.
    Não substitua FEM por heurística, malha por tesselação visual, CAM por lista de coordenadas ou simulação por G-code.
    Não libere fabricação ou máquina. Exija aprovação humana.
    Produza JSON válido no schema e resumo conciso em português.
    Se faltar dado essencial, faça uma única pergunta objetiva; não adivinhe.

## 7. Perfil dos modelos

| Modelo | Papel permitido | Papel proibido |
|---|---|---|
| Qwen 0.5B | classificar pedido, preencher campos conhecidos, selecionar workflow fixo, resumir estados já produzidos | interpretar CAE, escolher material estrutural, definir cargas, aprovar engenharia, criar resultados |
| Qwen 7B | decompor requisitos, explicar falhas, propor plano de teste usando catálogo aprovado, preparar revisão humana | substituir solver, aprovar segurança, inventar capabilities ou ultrapassar gates |

Ambos usam as mesmas ferramentas determinísticas. O tamanho altera a qualidade da decomposição/explicação, não a autoridade, os critérios ou os resultados.

**Determinismo real:** fixar versões, inputs, unidades, fixtures, seeds quando aplicável, configurações do solver, schema, comandos e tolerâncias. Temperatura zero reduz variação textual, mas não torna inferência LLM matematicamente determinística. A decisão de gate é calculada por código, nunca pelo Qwen.

## 8. Comando curto recomendado ao usuário

O Harness deve aceitar esta intenção e normalizá-la:

    HIX CERTIFY PROFILE SUSP-37.5-TORNADO-BOXXER
    DOMAINS CAD,CAE,CAM,MATERIALS,METROLOGY,VUC
    MODEL AUTO
    MODE STRICT
    NO-MOCK TRUE
    RELEASE HUMAN-ONLY
    OUTPUT JSON,REPORT,EVIDENCE

MODEL AUTO escolhe um modelo disponível (0.5B ou 7B) apenas para planejamento. Probes, benchmarks e gates são executados pelo runtime determinístico.

## 9. Testes de aceitação obrigatórios

1. Mesmo request, ambiente, fixtures e versões produzem o mesmo status de gate e mesmos hashes de artefatos determinísticos.
2. Engine ausente resulta MISSING e bloqueia o perfil.
3. Binário presente sem adapter funcional resulta INSTALLED ou FAILED, nunca CERTIFIED.
4. Adapter funcional sem benchmark resulta CONNECTED, não CERTIFIED.
5. Resultado fora da tolerância resulta FAILED.
6. Mock/stub no caminho de produção invalida a evidência.
7. Qwen 0.5B e 7B recebem o mesmo JSON canônico e não alteram o status calculado pelo runtime.
8. Saída truncada, JSON inválido ou tool call fora da allowlist resulta BLOCKED.
9. Hash ou versão divergente invalida evidência anterior.
10. Nenhuma saída libera G-code para máquina física sem validação de máquina, simulação, revisão e aprovação humana.

## 10. Aplicação ao SUSP-37.5

Perfil requerido:
- CAD: STEP Boxxer original preservado, variante Tornado separada, round-trip e inspeção geométrica.
- CAE: malha, solver FEM, contato bengala/mesa, pré-carga, frenagem, impacto, torção, fadiga, convergência e benchmark.
- CAM: máquina/controlador identificados, stock/fixture, colisão, pós-processador e simulação.
- Materiais: liga, condição, tratamento e propriedades rastreáveis.
- Metrologia: diâmetros, distância entre centros, coluna, alinhamento e incerteza.
- VUC: manifesto, hashes, logs, resultados, proveniência e assinatura.
- Aprovação: responsável técnico habilitado.

Enquanto qualquer engine P0 estiver MISSING, UNVERIFIED, FAILED ou BLOCKED, o perfil global fica BLOCKED. Não emitir certificado de fabricação.

## 11. Critérios de conclusão desta especificação

- [ ] Schema JSON versionado e validador executável.
- [ ] Registry runtime e probes implementados.
- [ ] Adapters reais CAD, CAE e CAM identificados.
- [ ] Fixtures/benchmarks reproduzíveis.
- [ ] Testes de paridade Qwen 0.5B/7B.
- [ ] Integração VUC e evidências verificadas.
- [ ] CI independente para contratos, engines e benchmarks.
- [ ] Revisão PO, líderes de domínio e responsável técnico.

**Estado atual: SPECIFICATION ONLY.** Nenhum engine adicional é declarado instalado, conectado, executado, benchmarked ou certificado por este documento.
