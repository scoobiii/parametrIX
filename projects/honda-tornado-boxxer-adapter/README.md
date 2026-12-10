# PR 01 — Harness reproduzível e estudo BoXXer–Tornado

**Estado:** `BLOCKED / NÃO CERTIFICADO`
**Escopo deste PR:** tornar explícito o que o harness pode reproduzir e quais capacidades do ParametrIX foram verificadas para apoiar um estudo da adaptação. Este PR não libera peça, geometria de fabricação, análise CAE válida ou código CAM.

## Resultado principal

O ParametrIX contém um fluxo de regras chamado `executeQwenSimpleToolHarness`, mas esse caminho não chama Qwen: ele escolhe ações por regras no código. O runner local de inferência suporta somente variantes Qwen 2.5 de 0,5B, gera texto com temperatura 0,2 e top-p 0,9, e não fixa seed. O runner Molt aceita um endpoint OpenAI-compatible e usa por padrão `qwen2.5-coder-7b-instruct`, com temperatura zero, mas não fixa seed nem hash do modelo. Portanto, **o resultado de inferência do Qwen 0,5B ou 7B não está certificado como idêntico entre execuções**. O contrato proposto separa decisão semântica testável, inferência probabilística e telemetria variável.

O VUC registra hashes e assina os dados de uma execução; a implementação cria um novo par de chaves Ed25519 a cada certificado. Isso demonstra integridade interna do registro, não identidade confiável do signatário, exatidão semântica do Qwen, resistência mecânica ou certificação do produto.

## Evidência de entrada e divergência geométrica

O STEP fornecido foi mantido intacto e não foi copiado para o repositório. SHA-256: `648f52682c6154fad7e4f1cb4ab0dd03578de5dc02cafbb4a2eb2ceefc26849d`. O arquivo se declara AP214 e contém 18 entidades `MANIFOLD_SOLID_BREP`. A importação exploratória separada do app exibiu uma montagem BoXXer com 22 malhas distribuídas em seis componentes de nível superior; o envelope aproximado de 90,3 × 426,3 × 192,6 mm pertence à montagem, não às mesas customizadas.

A página oficial SRAM do modelo candidato FS-BXR-ULT-C2 informa tubos superiores de alumínio de parede reta, Ø35 mm [1]. O usuário reportou medição de Ø37,5 mm. A revisão/serial exatos do STEP não foram confirmados, então a diferença é uma **divergência a resolver**, não prova de que qualquer lado esteja errado. O STEP representa o garfo e suas coroas RockShox; não contém as mesas customizadas para a Honda Tornado. As cotas centrais a preservar ainda não foram identificadas nem medidas.

## O que foi e não foi certificado

- **Repetibilidade de regras:** há teste de regressão para comparar a projeção semântica de duas execuções com o mesmo commit, projeto, contexto e pedido. Campos de tempo e duração são excluídos intencionalmente. Esse teste só cobre o roteador SimpleTool e ainda precisa passar em CI.
- **Qwen 0,5B/7B:** não certificado. Deve ser avaliado por corpus de prompts/saídas, modelo e runtime identificados por hash e critério de igualdade semântica. Temperatura zero, isoladamente, não é certificado de reprodutibilidade.
- **CAD:** importação STEP existe no código; há uma ponte para FreeCAD, mas FreeCAD não está instalado neste sandbox e não há gerador específico das mesas adaptadoras.
- **CAE:** o estimador estrutural existente se declara heurístico e não FEM. Não prova que a resistência foi mantida.
- **CAM:** há cálculo preliminar de percurso, mas o preflight de liberação continua bloqueado; pós-processador, máquina, fixação, colisões e inspeção não foram qualificados para esta peça.
- **Adaptação física:** sem cotas centrais, geometria das duas mesas, identificação exata do garfo, material, cargas e ensaios, permanece `UNVERIFIED`.

## Pedido canônico para triagem do harness

Use o texto e o envelope de entrada definidos em [`HARNESS_DETERMINISTIC_CONTRACT.md`](./HARNESS_DETERMINISTIC_CONTRACT.md). A resposta válida para a situação atual é `BLOCKED`, com as lacunas listadas. Nenhum pedido ao Qwen pode converter ausência de evidência em `PASS`. Para repetir resultados de forma determinística, execute o kernel de regras com entrada congelada e compare somente a projeção semântica; use o Qwen apenas para propor uma intenção estruturada, sujeita a validação de esquema e gates de engenharia.

## Arquivos do caso

- [`adapter.spec.json`](./adapter.spec.json): requisito e entradas ausentes em formato estruturado.
- [`ENGINE_CAPABILITY_MATRIX.json`](./ENGINE_CAPABILITY_MATRIX.json): capacidades no código, execução observada e lacunas.
- [`HARNESS_DETERMINISTIC_CONTRACT.md`](./HARNESS_DETERMINISTIC_CONTRACT.md): protocolo de repetibilidade e pedido canônico.
- [`ENGINEERING_VALIDATION_PLAN.md`](./ENGINEERING_VALIDATION_PLAN.md): gates CAD/CAE/CAM e segurança.

## Referências

[1]: https://www.sram.com/en/service/models/fs-bxr-ult-c2 "SRAM BoXXer Ultimate C2 Model Specifications"
[2]: https://www.sram.com/globalassets/document-hierarchy/service-manuals/rockshox/front-suspension/2019-2023-boxxer-service-manual.pdf "SRAM 2019-2023 BoXXer Service Manual"
