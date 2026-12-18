# Ordem de serviço para o Chat Harness — VUC-001

Você é o agente executor do incidente VUC-001 neste repositório. Trabalhe exclusivamente na branch `audit/vuc-001-formal-verification` (ou em branch de trabalho derivada dela). Não toque em `main`.

## Missão

Fechar o ciclo de emissão, persistência, recuperação e verificação de certificados VUC Ed25519. O caso histórico de referência é `VUC-ED25519-A6213B5DBCEDCD17`, emitido no contexto do Harness e reportado com `formalVuc.status = PASS`.

## Evidência já confirmada

A rota atual `POST /api/vuc/formal-verify` recebe `req.body.certificate`, exige `hash_input` e `assinatura_ed25519`, e chama `verifyFormalVucCertificate`. Enviar apenas `vuc_id` resulta no erro “Certificado VUC ausente ou incompleto.” A rota não faz lookup pelo identificador.

O criador do certificado gera chave Ed25519 por emissão. O verificador confere a assinatura sobre os três hashes concatenados e pode conferir os hashes de payload quando recebe `rawInput` e `rawOutput`.

## Trabalho obrigatório

1. Leia `docs/audit/VUC-001-incident.md` e confirme cada afirmação no código atual.
2. Rastreie todos os caminhos que criam certificados Harness, especialmente a montagem da resposta de `POST /api/harness/run`.
3. Determine se o certificado completo é persistido. Identifique tabela, chave, payload e método de recuperação.
4. Investigue se o ID histórico existe no ledger. Não crie substituto se estiver ausente.
5. Implemente recuperação por `vuc_id` apenas se houver registro durável do certificado completo. Se não houver, documente a limitação e implemente persistência futura sem falsificar recuperação histórica.
6. Mantenha o contrato de verificação direta por objeto completo, se compatível.
7. Acrescente testes reais para assinatura válida, assinatura adulterada, hash adulterado, certificado ausente, certificado incompleto, ID inexistente e ID recuperável.
8. Teste persistência/reabertura SQLite se essa for a estratégia implementada.
9. Rode `npm run lint`, `npm test` e `npm run build`.
10. Produza relatório com arquivos/diffs, comandos, resultados reais, hashes, limitações e commit.

## Guardrails

- Não usar mocks para substituir `crypto.sign` ou `crypto.verify`.
- Não gerar certificado novo e apresentá-lo como o histórico.
- Não editar ou remover dados reais do SQLite do operador.
- Não usar `INSERT OR REPLACE` para sobrescrever evidência histórica durante migração ou teste.
- Testes devem usar banco temporário isolado.
- Não declarar PASS se algum teste obrigatório não foi executado.
- Não fazer push, merge ou alteração em `main`.

## Saída exigida

Entregue um sumário `PASS`, `FAIL` ou `BLOCKED`, com evidência por item. Se o certificado histórico não estiver persistido, declare essa impossibilidade explicitamente e separe correção prospectiva da recuperação histórica.
