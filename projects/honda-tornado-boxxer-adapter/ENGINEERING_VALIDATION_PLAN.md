# Plano de validação — adaptação BoXXer–Honda Tornado

**Revisão:** 0.1
**Status:** planejamento bloqueado; **não liberado para fabricação, ensaio em via ou uso**.
**Regra de evidência:** dado sem proveniência, instrumento/método, incerteza e responsável = `UNVERIFIED`.

## 1. Objetivo e limites

Definir gates de engenharia para avaliar duas mesas customizadas que interfaceiam uma suspensão RockShox BoXXer com uma Honda Tornado. O STEP recebido é uma montagem do garfo BoXXer; não contém as mesas customizadas da motocicleta. O arquivo original permanece imutável. Nenhum dado desta revisão demonstra que a resistência mecânica foi mantida.

O pedido do usuário é conservar cotas centrais e ampliar furos laterais para Ø37,5 mm. A cota de 37,5 mm é também uma medição reportada pelo usuário, não uma tolerância de projeto nem um ajuste de alojamento. É necessário definir a peça medida, os pontos de medição, a incerteza, a função e o eixo dos furos. As cotas centrais não foram fornecidas.

## 2. Divergência a resolver antes do CAD

A especificação SRAM do modelo BoXXer Ultimate FS-BXR-ULT-C2 informa tubo superior de alumínio com parede reta e Ø35 mm [1]. O STEP fornecido não foi vinculado a esse ID por número de série. A medida reportada de Ø37,5 mm diverge em 2,5 mm e não permite inferir folga, interferência ou diâmetro final do clamp. Confirmar modelo/serial e medir o tubo e a geometria das mesas com instrumento calibrado. O manual de serviço da série informa torques próprios para os parafusos das coroas BoXXer original [2]; eles não são especificação de aperto das mesas customizadas e não devem ser transferidos.

## 3. Gates de engenharia

| Gate | Evidência requerida | Estado/critério |
|---|---|---|
| G0 — Identificação e requisitos | Serial/modelo/ano; levantamento de interfaces; função dos furos; requisitos de rigidez, vida e uso; análise de riscos | `BLOCKED`: identidade e requisitos não fechados |
| G1 — Medição e datums | STEP/desenho confiável das duas mesas; cotas centrais, datums, tolerâncias; tubo medido em seções/orientações; instrumento e incerteza registrados | `BLOCKED`: cotas centrais e mesas customizadas ausentes |
| G2 — CAD paramétrico | Sólidos B-Rep verdadeiros; baseline imutável; dimensão controlada; comparação before/after demonstrando invariantes centrais; espessura mínima e raios; desenho GD&T; verificação por kernel independente | Não iniciar feature Ø37,5 até G1 aprovado |
| G3 — Material/processo | Liga, têmpera/tratamento, certificados de lote, propriedades allowables, direção de laminação/forjamento, processo, corrosão e acabamento | `UNVERIFIED` |
| G4 — CAE estrutural | FEM independente com não linearidade de contato e aperto, condições de contorno justificadas, casos de frenagem/impacto/torção/tração lateral, convergência de malha, sensibilidade, critérios de escoamento e fadiga; revisão independente | `BLOCKED`: o estimador ParametrIX existente declara `heuristic-not-fem` |
| G5 — Protótipo e ensaio | Protótipo rastreável; fixture representativo; ensaios instrumentados estáticos, cíclicos e de impacto definidos por responsável técnico; inspeção antes/depois e critérios de rejeição | `BLOCKED`: sem protótipo ou protocolo validado |
| G6 — Desenho e inspeção | Desenho controlado, tolerâncias, acabamento, torque especificado por cálculo/teste, plano de medição, rastreabilidade e revisão | `BLOCKED` |
| G7 — CAM | Somente após G0–G6 aceitos: blank, setup, fixação, ferramenta, máquina, pós-processador, simulação de colisão e inspeção de primeira peça | `BLOCKED`; não emitir NC/G-code |
| G8 — Revisão e liberação | Revisão técnica independente, documentação completa, desvios encerrados e responsável legal habilitado conforme jurisdição/aplicação | `BLOCKED` |

## 4. O que significaria “manter cotas centrais”

Definir primeiro um baseline nominal, identificadores de datum, sistema de coordenadas, unidade, tolerância e método de inspeção. Para cada cota central, registrar valor de origem, valor do modelo novo e diferença calculada, com tolerância/critério aprovados antes da análise. Sem desenho/modelo das mesas customizadas, não há referência numérica para comparar. O envelope global da montagem STEP não substitui essas cotas.

## 5. Controles CAD/CAE/CAM

- Preservar o hash do STEP original em armazenamento read-only; criar arquivo derivado versionado somente após aprovação de G1.
- Separar componentes RockShox originais das novas mesas. Manter referências e parâmetros controlados explícitos; não converter malha visual em suposto B-Rep de fabricação.
- Comparar quantitativamente as geometrias baseline e modificada. Reportar remoção de material, espessura remanescente, distâncias de borda e concentração de tensão antes de declarar uma opção viável.
- Construir modelos CAE com material real, preload/contato, apoios que representem o conjunto e condições de uso documentadas. Verificar solver e malha contra casos de referência; revisar resultados por engenheiro independente.
- Bloquear CAM e saída NC até aprovação dos gates prévios, qualificação da máquina/pós-processador, verificação de colisão e plano de inspeção.

## 6. Critério de status

- `PASS`: critério quantitativo pré-aprovado atendido com dados rastreáveis e revisão assinada.
- `FAIL`: critério não atendido.
- `BLOCKED`: pré-requisito essencial ausente ou ferramenta não qualificada.
- `UNVERIFIED`: hipótese sem evidência adequada.

A repetibilidade do harness e a integridade VUC são evidências do software/registro. Nenhuma delas substitui cálculo estrutural validado, ensaio físico ou aprovação de engenharia.

## References

[1]: https://www.sram.com/en/service/models/fs-bxr-ult-c2 "SRAM BoXXer Ultimate C2 Model Specifications"
[2]: https://www.sram.com/globalassets/document-hierarchy/service-manuals/rockshox/front-suspension/2019-2023-boxxer-service-manual.pdf "SRAM 2019-2023 BoXXer Service Manual"
