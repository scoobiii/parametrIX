# ParametrIX — Menu de Recursos de Engenharia UGEE1000BR

**Status:** especificação funcional de navegação; implementação de UI pendente.

## Menu principal: Engenharia UGEE1000BR

1. **Visão geral**
   - Dashboard do projeto
   - Estado dos gates G0–G9
   - Indicadores de evidência PASS / FAIL / UNVERIFIED
   - Alertas, riscos e pendências

2. **Projeto CAD**
   - Árvore de produto / WBS
   - Conjuntos e componentes
   - Modelos paramétricos
   - Interfaces e envelopes de manutenção
   - Revisões, desenhos e lista de materiais
   - Importação/exportação controlada

3. **Simulação CAE**
   - Ciclo termodinâmico
   - Combustão e escoamento
   - Transferência de calor / recuperação
   - CFD
   - FEA / tensões / fadiga
   - Vibração e rotor dinâmica
   - Controle e transientes
   - Verificação, convergência e correlação experimental

4. **Manufatura CAM**
   - Roteiros de fabricação
   - Setup e ferramentas
   - Simulação de usinagem
   - Inspeção dimensional
   - Liberação de fabricação (bloqueada até gate G4/G5 e desenho aprovado)

5. **Biblioteca de Engenharia**
   - Materiais e propriedades com fonte
   - Combustíveis e certificados por lote
   - Componentes e datasheets
   - Normas e códigos (edição, jurisdição e licença)
   - Modelos, correlações e dados de referência
   - Fornecedores e homologação

6. **Energia e Termodinâmica**
   - Compressor / combustor / turbina
   - Gerador e balanço elétrico
   - Recuperação de calor
   - Balanço de massa e energia
   - Consumo e eficiência (fronteira PCI/PCS explícita)

7. **Refrigeração e TIAC**
   - Chiller de absorção
   - Circuito de água gelada (meta de estudo: 7 °C)
   - Bombas, trocadores e rejeição térmica
   - Sala de TI e mapas térmicos
   - Meta ambiental 15 °C / 60% UR (requisito a confirmar contra norma/classe aplicável)

8. **Laboratório e Ensaios**
   - Câmara climática — perfis europeus
   - Câmara climática — perfis tropicais
   - Dinamômetro / banco de carga
   - Ensaios de combustível e materiais
   - FAT / SAT / comissionamento
   - Instrumentação e calibração
   - Protocolos, dados brutos e incerteza

9. **MEE / Fog — Pesquisa**
   - Hipótese e configuração de injeção
   - Qualidade e consumo de água
   - Distribuição de gotas / evaporação
   - Arraste, corrosão e erosão
   - Emissões e comparação com caso-base
   - Intertravamentos e critérios de parada

10. **ERP / Qualidade**
    - BOM e rastreabilidade
    - Compras e fornecedores
    - Ordens de fabricação
    - Inspeção e não conformidades
    - Manutenção e sobressalentes
    - Gestão de mudanças (ECR/ECO)

11. **VUC / Evidências**
    - Matriz requisito–verificação
    - Evidências e proveniência
    - Hashes e assinaturas
    - Gate de qualidade
    - Registro PASS / FAIL / UNVERIFIED
    - Auditoria e trilha de alterações

12. **Segurança e Conformidade**
    - HAZID / HAZOP / FMEA
    - ESD e matriz causa-efeito
    - Segurança elétrica e de máquinas
    - Incêndio, combustível e áreas classificadas
    - Normas e licenciamento

## Regras de interface e governança

- Cada objeto tem ID estável, responsável, revisão, estado, origem e links para requisitos e evidências.
- O menu não deve apresentar ações de fabricação/operação como disponíveis quando gates de segurança/liberação não estiverem aprovados.
- Simulação, CAD conceitual e dados de referência devem ser visualmente distintos de resultados medidos e desenhos liberados.
- Estados desconhecidos aparecem como UNVERIFIED, nunca como PASS por omissão.
- A interface móvel prioriza árvore compacta, painéis laterais e abertura progressiva de submenus; desktop pode exibir navegação expandida.
- A especificação não afirma que estes módulos já estejam implementados.
