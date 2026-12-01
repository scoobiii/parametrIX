# UGEE1000BR — Plano de Engenharia, Construção, Validação e Ensaios

**Status:** PLANEJAMENTO / PROPOSTA DE ENGENHARIA — NÃO LIBERADO PARA FABRICAÇÃO  
**Projeto:** UGEE1000BR — sistema integrado de geração, recuperação térmica e infraestrutura de TI  
**Combustível de projeto:** etanol (a validar experimentalmente)  
**Revisão:** 0.1  
**Regra de evidência:** PASS somente com dados rastreáveis, método, instrumento calibrado, incerteza e responsável. Ausência de evidência = UNVERIFIED; reprovação = FAIL.

## 1. Objetivo e limites

Este documento estabelece o roteiro para transformar o conceito UGEE1000BR em projeto de engenharia verificável. A arquitetura funcional a estudar compreende turbina a gás, compressor, combustor, turbina de potência/gerador, recuperação de calor, chiller de absorção, circuito de água gelada para TIAC, condicionamento ambiental da sala de TI e investigação de injeção controlada de água/neblina (MEE/fog).

Nenhuma potência, eficiência, consumo, emissão, vida útil, compatibilidade do etanol, capacidade de refrigeração ou condição de operação é considerada demonstrada por este plano. A designação “1000” não constitui garantia de 1.000 kW. Dados de equipamentos de referência não podem ser transferidos como desempenho do UGEE1000BR.

O conjunto é conceitual até que engenharia detalhada, análise de perigos, dimensionamento, protótipos, ensaios e revisão independente sejam concluídos. Não usar geometria conceitual ou modelos simplificados para fabricação, compra, operação ou certificação.

## 2. Arquitetura a validar

1. **Conversão primária:** admissão e filtragem de ar; compressor; combustor; turbina; exaustão; partida, lubrificação, vedação e proteção.
2. **Combustível:** armazenamento, condicionamento, bombeamento, medição, purga, detecção de vazamento e corte de emergência. Etanol requer estudo específico de materiais, água, corrosão, ignição, compatibilidade de elastômeros, atomização e estabilidade de chama.
3. **Geração elétrica:** gerador, conversão/condicionamento, sincronismo ou operação isolada, proteção elétrica, aterramento e cargas auxiliares.
4. **Recuperação térmica:** trocadores, bypass, chaminé, controle de contrapressão, isolamento, expansão térmica e proteção contra queimaduras/incêndio.
5. **Refrigeração por absorção:** avaliação de tecnologia e par de trabalho, fonte térmica, rejeição de calor, bomba, torre/dry cooler e circuito de água gelada.
6. **TIAC e sala de TI:** circuito secundário, bombas, filtros, válvulas, redundância, controle de umidade e distribuição térmica. O alvo de água gelada de 7 °C é uma condição de projeto a estudar, não uma garantia de capacidade.
7. **MEE/Fog:** somente como linha experimental separada, com qualidade de água controlada, medição de gota/umidade, separação de líquido e intertravamentos. Não introduzir água na máquina sem validação do fabricante e análise de risco.
8. **Controle e segurança:** PLC/SCADA, sensores redundantes, alarmes, ESD, registro de eventos, cibersegurança e operação degradada segura.

## 3. Bases de projeto e balanços

### 3.1 Definição das condições de contorno

Antes de dimensionar, congelar e registrar: altitude e pressão barométrica; temperatura e umidade do ar; composição e propriedades do combustível por lote; perdas de carga de admissão/exaustão; perfil de carga elétrica; disponibilidade de água; temperatura de rejeição; limites acústicos e ambientais; regime de operação; estratégia de redundância; critérios de disponibilidade e vida de projeto.

Construir uma matriz de casos: partida a frio, partida quente, carga parcial, carga nominal pretendida, rejeição brusca de carga, trip, parada normal, falha de ventilação, alta temperatura ambiente, umidade elevada, poeira/salinidade quando aplicável e indisponibilidade de utilidades.

### 3.2 Termodinâmica — ciclo de potência

Para cada ponto de operação, calcular com propriedades consistentes e registrar hipóteses:

- Vazão mássica, pressão e temperatura em cada estação.
- Razão de pressão do compressor e eficiência isentrópica.
- Trabalho específico do compressor e da turbina.
- Balanço de massa e energia do combustor, incluindo PCI/PCS e composição real do etanol.
- Trabalho líquido, potência no eixo, potência elétrica bruta e líquida após auxiliares.
- Consumo específico de combustível e eficiência térmica, com base PCI ou PCS explicitada.
- Perdas de pressão, perdas mecânicas, eficiência do gerador e perdas de conversão.
- Temperatura e composição dos gases de exaustão e energia recuperável.

Equações de referência (com estados e convenções definidos no relatório de cálculo):

`\dot Q_{comb}=\dot m_f\,PCI\,\eta_{comb}`

`\dot W_{liq}=\dot W_t-\dot W_c-\dot W_{mec,perdas}`

`P_{el,liq}=P_{eixo}\eta_{gerador}-P_{aux}`

`\eta_{el}=P_{el,liq}/(\dot m_f PCI)`

Estas relações são balanços de primeira ordem, não substituem mapas de compressor/turbina, combustão, propriedades reais, perdas, dinâmica ou análise de estabilidade.

### 3.3 Recuperação térmica e chiller de absorção

Determinar a energia térmica efetivamente recuperável respeitando pinch point, aproximações mínimas, contrapressão, corrosão, incrustação, transientes e limites de materiais. O calor disponível na exaustão não é automaticamente igual ao calor útil entregue ao gerador do chiller.

Para o chiller, fechar balanço completo entre calor fornecido, carga frigorífica, rejeição de calor e potência de bombas/ventiladores. Calcular COP térmico e COP global com fronteiras claramente definidas. Avaliar desempenho em carga parcial e em condições de rejeição de calor tropicais.

`COP_{abs}=Q_{frio}/Q_{gerador}`

`Q_{rejeitado}\approx Q_{gerador}+Q_{frio}+W_{aux}`

Estudar se o equipamento de absorção escolhido consegue fornecer água a 7 °C sob as temperaturas reais de água de resfriamento e fonte térmica. Verificar cristalização, corrosão, vácuo, purga, controle e proteção do fluido de trabalho conforme tecnologia selecionada.

### 3.4 TIAC e condição ambiental ISO

A meta de água gelada a 7 °C deve ser validada no ponto de entrega e sob carga térmica representativa, incluindo ΔT, vazão, perda de carga, capacidade de bombeamento, condensação e controle anticondensação.

A condição de sala de TI “15 °C / 60% UR” será tratada como requisito ambiental do projeto, com tolerâncias e método de medição a serem formalmente definidos. Confirmar a edição e a classe aplicável da norma ISO/IEC 22237 (ou norma contratual aplicável) antes de declarar conformidade. Não atribuir automaticamente 15 °C/60% a uma classe ISO sem verificação documental. Avaliar também limites de equipamentos de TI, ponto de orvalho, uniformidade espacial, gradientes e transientes.

### 3.5 MEE/Fog — hipótese experimental

Definir primeiro o significado técnico de MEE no projeto e a localização exata da injeção. Investigar separadamente: (a) neblina na admissão, (b) resfriamento evaporativo indireto, ou (c) outra configuração. Não são intercambiáveis.

Medir distribuição de gotas, evaporação, umidade, temperatura, pressão, perda de carga, arraste de líquido, qualidade da água, deposição, corrosão, erosão, estabilidade de combustão, emissões e resposta transitória. Instalar separador/demister e corte automático quando aplicável. Proibir carryover de gotas para compressor ou equipamento sem aprovação formal do OEM. Avaliar consumo e tratamento de água, purga e descarte; benefício ambiental só pode ser declarado após inventário e comparação de ciclo de vida/fronteira equivalente.

## 4. Plano construtivo por gates

| Gate | Entregáveis obrigatórios | Critério de saída |
|---|---|---|
| G0 — Requisitos | URS, fronteiras, perfis de carga, clima, combustível, códigos e normas | Requisitos aprovados e rastreáveis |
| G1 — Viabilidade | balanços preliminares, mapa de energia, riscos, alternativas tecnológicas | revisão independente sem riscos críticos abertos |
| G2 — Engenharia básica | PFD, P&ID, listas de linhas/instrumentos, layout, cargas, interfaces, filosofia de controle | revisão HAZID e congelamento de interfaces |
| G3 — Engenharia detalhada | desenhos, especificações, materiais, cálculos, FMEA/HAZOP, SIL quando aplicável, proteção elétrica e civil | aprovação técnica multidisciplinar |
| G4 — Aquisição/fabricação | qualificação de fornecedores, rastreabilidade, certificados, inspeção e plano de qualidade | inspeções e documentação aceitas |
| G5 — FAT/subsistemas | ensaios de fábrica, calibração, pressão/estanqueidade conforme código, intertravamentos | protocolos assinados e desvios encerrados |
| G6 — Montagem e SAT | inspeção de instalação, alinhamento, flushing, loop checks, aterramento, testes funcionais | SAT aprovado e permissões válidas |
| G7 — Comissionamento | partida escalonada, sincronismo, carga, trip, ESD, desempenho e emissões | critérios de aceitação cumpridos |
| G8 — Qualificação ambiental | câmara climática, dinamômetro/carga e integração térmica | envelopes climáticos e funcionais comprovados |
| G9 — Operação assistida | confiabilidade, manutenção, consumo, emissões, lições aprendidas | relatório final e aceite do proprietário |

Nenhum gate autoriza avançar por simples ausência de falha observada. Toda pendência deve ter responsável, prazo, risco e disposição formal.

## 5. Campanha de ensaios

### 5.1 Bancada e subsistemas
- Caracterização do combustível por lote e compatibilidade de materiais.
- Ensaios de bombas, válvulas, filtros, injetores e instrumentação.
- Testes de pressão, estanqueidade, vibração, isolamento e continuidade conforme normas aplicáveis.
- Calibração rastreável de pressão, temperatura, vazão, torque, rotação, potência, umidade e gases.
- Ensaios de trocadores e circuito térmico; curva de desempenho do chiller.
- Testes de PLC, alarmes, permissivos, intertravamentos, ESD e perda de energia/comunicação.

### 5.2 Dinamômetro / carga elétrica
O banco de ensaio deve ser especificado por engenheiro responsável e compatível com torque, rotação, potência, energia dissipada, contenção, ventilação, incêndio e segurança elétrica. A campanha deve incluir:
- mapa torque × rotação e potência × rotação;
- carga parcial, pontos estabilizados e rampas;
- partida, parada, rejeição de carga e resposta a transientes;
- vibração, temperatura de mancais, óleo, pressão e temperaturas de escape;
- potência bruta/líquida, auxiliares e consumo de combustível;
- repetibilidade, incerteza e balanço de energia;
- testes de proteção, overspeed e trip em instalação aprovada.

Não definir limites de overspeed, temperatura ou pressão por estimativa: usar limites de projeto/OEM aprovados.

### 5.3 Câmara climática — perfis europeus e tropicais

Executar primeiro em simulador digital e subsistemas não combustivos. O ensaio de máquina completa em câmara climática só poderá ocorrer em instalação industrial projetada para combustão, exaustão, combustível, incêndio, ruído e dissipação térmica; uma câmara ambiental convencional não é adequada.

Criar perfis representativos, sem assumir que um único clima representa todo continente:
- **Europa fria:** partida/soak a frio, congelamento de utilidades quando aplicável, condensação e transição para carga.
- **Europa temperada:** operação estável e ciclos sazonais.
- **Tropical úmido:** alta temperatura e umidade, ponto de orvalho elevado, condensação e capacidade reduzida de rejeição térmica.
- **Tropical quente/seco:** alta temperatura, baixa umidade e poeira conforme local.
- **Tropical costeiro:** umidade e salinidade, com ensaios de corrosão apropriados em componentes e cupons.

Temperaturas, umidades, rampas, tempos de soak e ciclos devem ser derivados dos locais de implantação, dados meteorológicos de referência, especificações dos equipamentos e normas de ensaio escolhidas. Registrar o perfil exato e não generalizar resultados além do envelope ensaiado.

### 5.4 Integração de absorção, TIAC e sala de TI
- Mapear simultaneamente temperatura de fonte térmica, vazão, água gelada de ida/retorno, água de rejeição e carga frigorífica.
- Demonstrar estabilidade de 7 °C no ponto de entrega e sob diferentes cargas.
- Medir condição ambiental em malha espacial, incluindo pontos quentes/frios e retorno.
- Demonstrar controle da meta 15 °C/60% UR apenas se ela for confirmada pela norma/requisito contratual aplicável.
- Ensaiar perda de chiller, bomba, ventilador, energia e sensor; comprovar redundância e sequência de fallback.
- Medir COP e energia parasita total, não apenas desempenho nominal do chiller.

### 5.5 MEE/Fog
Ensaios em bancada independente e depois em subsistema autorizado. Matriz de água sem injeção / com injeção em níveis aprovados, com repetição e controles. Quantificar desempenho, água consumida, arraste, emissões, corrosão, erosão e estabilidade. Interromper imediatamente se houver líquido arrastado, vibração anormal, instabilidade de chama, ultrapassagem de limites ou falha de sensor.

## 6. Instrumentação, dados e incerteza

Cada canal deve ter tag, faixa, unidade, classe de exatidão, calibração vigente, localização, frequência de aquisição, sincronização temporal e responsável. Preservar dados brutos imutáveis, configuração de teste, versão de software, certificados, fotos, desvios e hashes SHA-256. Calcular incerteza combinada e expandida; não reportar casas decimais incompatíveis com a incerteza. Repetir pontos críticos para estimar repetibilidade.

## 7. Segurança, meio ambiente e conformidade

Executar HAZID/HAZOP, FMEA, análise de incêndio/explosão, classificação de áreas, ventilação, detecção de gás/vapor, contenção de combustível, ESD, proteção contra sobrepressão, segurança de máquinas, ruído, emissões e análise de risco elétrico. Identificar normas brasileiras e internacionais aplicáveis com profissional habilitado: NR-10, NR-12, NR-13 quando aplicável, NR-20, normas ABNT/IEC/ISO, códigos de vasos/tubulações e exigências ambientais/licenciamento locais. A lista final depende da jurisdição, configuração e autoridade competente.

Não realizar teste com combustível, combustão, alta rotação ou alta potência em ambiente improvisado ou sem instalação licenciada, projeto de segurança, equipe qualificada e plano de emergência.

## 8. CAE, CAD e CAM no ParametrIX

- **CAD:** modelos paramétricos por subsistema, interfaces, envelope de manutenção, materiais e revisão. Identificar claramente geometria esquemática versus liberada.
- **CAE:** modelos 1D de ciclo/energia, transferência de calor, CFD, FEA, vibração/rotor dinâmica e análise de controle. Cada modelo deve declarar hipótese, malha, condições de contorno, convergência, verificação e validação experimental.
- **CAM:** somente após desenho liberado, tolerâncias, material, processo, plano de inspeção e aprovação de fabricação. Nenhum CAM derivado de modelo conceitual.
- **Integração:** IDs únicos de requisito, componente, análise, ensaio, não conformidade e evidência; rastreabilidade bidirecional.

## 9. Critérios de aceitação e classificação VUC

Classificar cada requisito e ensaio como:
- **PASS:** critério quantitativo pré-aprovado atendido, dados completos, calibração e incerteza válidas, revisão assinada.
- **FAIL:** critério não atendido ou condição de segurança violada.
- **UNVERIFIED:** ensaio não executado, dado ausente, método inadequado, calibração vencida ou evidência insuficiente.

Não converter UNVERIFIED em PASS por simulação isolada. Simulação é evidência de modelo, não prova de desempenho físico. Registrar proveniência, timestamp, hash de artefatos e assinatura do responsável; aplicar prova criptográfica VUC quando disponível.

## 10. Entregáveis finais

URS; bases de projeto; cálculos termodinâmicos; PFD/P&ID; especificações e datasheets; CAD/CAE/CAM controlados; HAZID/HAZOP/FMEA; matriz de requisitos-verificação; protocolos e relatórios FAT/SAT; dados brutos e certificados; relatório de incerteza; relatório de emissões/água; plano de manutenção; manual de operação segura; dossiê de fabricação e prontuário aplicável; revisão independente e aceite.

**Conclusão:** este plano organiza o trabalho necessário. Não comprova viabilidade, desempenho, segurança, conformidade normativa ou prontidão para construção do UGEE1000BR.
