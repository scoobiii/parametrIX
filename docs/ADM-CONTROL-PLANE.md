# ADM — Control Plane do ParametrIX

## Objetivo
Painel administrativo para governar ambiente, repositório, dependências, banco de testes, agentes HIX, operações CAD/CAE/CAM/ERP e laboratório de turbinas. O ADM coordena; não substitui o HIX como runtime de agentes nem o VUC como verificador independente.

## Papéis de agentes
- ADM-ENV: diagnóstico do SO, arquitetura, runtime, recursos e caminhos.
- ADM-REPO: integridade Git, branches, PRs, proveniência e licenças.
- ADM-DEPS: lockfiles, SBOM, vulnerabilidades e compatibilidade.
- ADM-DB: migrações, isolamento, backup/restore e permissões.
- CAD-AGENT, CAE-AGENT, CAM-AGENT, ERP-AGENT: operações por domínio.
- LAB-DYNO: instrumentação e dinamômetro.
- LAB-CLIMATE: câmara climática e perfis ambientais.
- LAB-DATA: metrologia, aquisição, sincronização e incerteza.
- VUC: Validator Universal Connector; valida evidências sem executar a atividade que verifica.

Papéis no catálogo não significam agentes provisionados. Provisionamento real exige HIX runtime, identidade, escopos de ferramentas, política de aprovação e testes de integração.

## Banco de testes e segredos
A senha nunca deve ser enviada a LLM/agente, gravada em SQLite de negócio, versionada ou exibida em logs. Usar secret manager do host/CI, credencial de curta duração e RBAC. O servidor deve autenticar o operador, validar escopo, abrir conexão isolada, aplicar timeout, limitar operações destrutivas e registrar auditoria sem registrar segredo. SQLite local não possui senha nativa; proteger por permissões do sistema de arquivos e autenticação/autorização da aplicação. Para DB externo, usar mecanismo nativo de credenciais do fornecedor.

Até a implementação dos endpoints server-side, o painel oferece diagnóstico somente leitura e não habilita teste de credenciais, migração, reset ou restore.

## Laboratório de turbinas
Equipamentos previstos:
1. Dinamômetro: torque, velocidade, potência, célula de carga, freio, overspeed, vibração e parada de emergência.
2. Câmara climática: faixa e uniformidade certificadas, rampas, estabilização, sensores redundantes e intertravamentos.
3. DAQ/metrologia: pressão, temperatura, vibração, vazão, combustível, sincronização, calibração e incerteza.

Perfis de ensaio:
- Referência ISO: selecionar a norma e edição aplicável ao tipo de turbina e ao objetivo do ensaio; registrar condições ambientais e correções.
- Quente/frio: envelope definido por requisitos do fabricante, instalação, materiais, combustível, lubrificação, limites térmicos e análise de risco. Não assumir temperaturas universais.
- Cada ensaio deve ter plano aprovado, matriz de sensores, calibrações válidas, limites de abortagem, operador responsável, dados brutos imutáveis e relatório rastreável.

Normas a avaliar por engenharia responsável (edição e escopo precisam ser confirmados antes do uso): ISO 2314 (ensaios de aceitação de turbinas a gás), ISO 3977 (aquisição/aplicação de turbinas a gás), ISO 21789 (segurança de aplicações de turbinas a gás), além de requisitos contratuais, locais e do fabricante. Não é uma declaração de conformidade.

## Estados VUC
- PASS: evidência suficiente, íntegra e reproduzível.
- FAIL: violação comprovada.
- UNVERIFIED: dados ausentes, instrumento sem calibração, adaptador desconectado ou prova incompleta.

Cobertura de testes de software não demonstra segurança de bancada, desempenho físico nem certificação de produto.
