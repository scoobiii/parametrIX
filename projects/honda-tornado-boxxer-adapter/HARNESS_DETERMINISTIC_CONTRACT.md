# Contrato de pedido e repetibilidade do harness

## 1. O que pode ser determinístico

A rota `executeQwenSimpleToolHarness` é um roteador por regras. Apesar do nome e do rótulo exibido, essa função não executa inferência Qwen. Para entradas idênticas — mesmo commit, texto UTF-8, camada, catálogo ordenado de projetos e contexto — a decisão semântica pode ser comparada de forma determinística. Duração e `executedAtIso` variam e devem ficar fora dessa comparação.

O modelo Qwen deve ser tratado como **proponente de uma intenção**, não como solver CAD/CAE/CAM. Temperatura 0 reduz uma fonte de variação, mas não substitui pinagem de pesos/runtime/contexto nem garante igualdade entre 0,5B e 7B. O runner local da aplicação usa Qwen 0,5B a temperatura 0,2 e top-p 0,9. O runner Molt aceita Qwen 7B via endpoint externo e usa temperatura 0, sem seed fixa. Nenhum dos dois foi executado nesta tarefa.

## 2. Pedido canônico para o caso atual

Enviar ao harness exatamente este pedido de **triagem somente leitura**:

> Audite somente o caso `honda-tornado-boxxer-adapter`, revisão `0.1`. Use o STEP cujo SHA-256 é `648f52682c6154fad7e4f1cb4ab0dd03578de5dc02cafbb4a2eb2ceefc26849d`. Não altere nem exporte a geometria. Registre Ø37,5 mm apenas como medida reportada pelo usuário e compare-a com a especificação oficial de Ø35 mm do modelo candidato SRAM FS-BXR-ULT-C2, sem presumir que o STEP tenha esse serial. As cotas centrais das mesas são desconhecidas; registre `null`. Retorne apenas JSON com `status`, `evidence`, `conflicts`, `unknowns`, `engineVerdict`, `releaseAllowed` e `nextGate`. Agora o status obrigatório é `BLOCKED`, `allRequiredEnginesAvailableAndQualified` é `false`, `releaseAllowed` é `false`, e resistência mecânica é `NOT_ASSESSED`. Não gere nem altere CAD, não rode CAE/CAM, não emita G-code/NC, não declare certificação e não invente cotas.

Esse pedido é uma fixture textual. A aplicação precisa validar a resposta contra um esquema tipado e as regras abaixo antes de persistir qualquer estado; texto do modelo, sozinho, não é barreira de segurança.

## 3. Envelope de entrada a congelar

Para cada execução comparável, registrar em JSON canônico:

- `caseId`, revisão do protocolo e commit Git;
- hash do STEP e hash de cada fonte/relatório usado no RAG;
- `layer`, `engineId`, prompt exato em UTF-8 e hash do prompt;
- lista ordenada dos projetos e contexto completo do workspace;
- nome/versão do runtime, arquitetura, tokenizer, template de chat e parâmetros;
- modelo exato, variante/quantização, origem e SHA-256 dos pesos;
- seed, temperatura, top-p, top-k, penalidade de repetição e limites de tokens, quando a interface realmente os suportar.

Se qualquer valor necessário estiver ausente, marque a execução `REPRODUCIBILITY_UNVERIFIED`. Não substitua desconhecidos por defaults silenciosos.

## 4. Comparação de repetibilidade

Execute ao menos 30 repetições por modelo usando entrada, workspace e dependências imutáveis. Compare a projeção semântica normalizada: `status`, projeto selecionado, ferramenta proposta, argumentos JSON normalizados, ações, decisão dos gates e fontes consultadas. Não compare timestamps nem duração. Para declarar repetibilidade do harness de regras, exigir igualdade em 30/30 repetições e testes unitários passando no commit registrado. Para comparar Qwen 0,5B contra 7B, exigir o mesmo resultado de decisão nas 30/30 execuções de cada modelo; qualquer divergência é `FAIL` para equivalência entre modelos, sem escolher silenciosamente um resultado.

Isso certifica apenas conformidade do corpus de teste e estabilidade da decisão de software sob a configuração registrada. Não prova que a resposta é verdadeira, que o projeto é mecanicamente seguro ou que modelos diferentes são equivalentes em todos os prompts.

## 5. Controles fail-closed

1. Validar JSON contra schema fechado (`additionalProperties: false`), enumerações e tipos; rejeitar texto fora do JSON.
2. Permitir somente ferramentas explicitamente autorizadas por execução. Para este caso, CAD/CAE/CAM modificadores e ferramentas de exportação permanecem bloqueados.
   **Esse controle ainda não está aplicado pelo runner Molt atual:** a allowlist padrão inclui `cad_run_structural_fea`, e o runner faz parse dos argumentos JSON sem validar localmente o objeto contra o schema da ferramenta. Não usar `--prompt` para este caso até implementar allowlist restrita por tarefa e validação de schema antes da chamada.
3. Tratar falta de fonte, cota, solver, material, carga, serial ou verificação como `BLOCKED`/`UNVERIFIED`, nunca como `PASS`.
4. Calcular igualdade semântica e hashes em código determinístico, fora da geração textual.
5. Registrar o output bruto, normalizado, hashes, versão do modelo e resultado de cada gate; nenhuma repetição pode apagar ou substituir uma anterior.
6. Um status `PASS` gerado pelo modelo é dado não confiável. Somente verificadores independentes podem determinar o resultado de um gate.

## 6. Interpretação do VUC

O verificador VUC pode comprovar que uma assinatura e os hashes de um certificado correspondem aos bytes verificados. O criador atual gera um par de chaves Ed25519 novo a cada certificado; não há, nesse fluxo, uma identidade de signatário ancorada em chave confiável. VUC não demonstra que um prompt teve a resposta correta, que o CAE foi FEM validado, que a geometria resiste às cargas ou que CAM está pronto para máquina. Qualquer certificado dessa execução deve ser rotulado como integridade/proveniência do artefato, não certificação de engenharia.

O helper `validateGeometryWithVuc` também usa proxies simples (volume, contagem de triângulos e fator de segurança informado); os rótulos de validade geométrica e `ISO 2768` que ele retorna não equivalem a checagem real de NURBS/B-Rep, tolerâncias de desenho ou inspeção metrológica.

## 7. Evidência do repositório

- Regras sem LLM: `src/kernel/qwenSimpleToolHarness.ts`.
- Inferência local e parâmetros atuais 0,5B: `src/server/localQwenRunner.ts`.
- Variantes locais catalogadas: `src/kernel/qwenProjectRagFinetune.ts`.
- Runner por endpoint externo, allowlist e temperatura zero no modo tool-call: `scripts/molt/parametrix_molt_runner.py`.
- Geração/verificação VUC: `src/server/vucFormalProof.ts`.
- Teste de repetibilidade semântica: `tests/qwenSimpleToolHarness.test.ts`.
