# VUC-001 — Divergência entre emissão e verificação formal VUC

**Status:** OPEN / investigação iniciada  
**Branch:** `audit/vuc-001-formal-verification`  
**Base:** `fix/calculix-deck-load-path`  
**Commit-base informado:** `35cfec2`  
**Certificado observado:** `VUC-ED25519-A6213B5DBCEDCD17`

## 1. Sintoma reproduzido

O operador informou que:

- `POST /api/harness/run` devolveu `formalVuc.status = PASS` e o identificador acima.
- `POST /api/vuc/formal-verify`, enviado com `{"vuc_id":"VUC-ED25519-A6213B5DBCEDCD17"}`, respondeu HTTP 400:
  `{"valid":false,"reason":"Certificado VUC ausente ou incompleto."}`

## 2. Evidência de código verificada na branch-base

Em `server.ts:7371-7379`, a rota:

1. lê o objeto completo de `req.body.certificate`;
2. exige que `certificate.hash_input` e `certificate.assinatura_ed25519` sejam strings;
3. passa esse objeto para `verifyFormalVucCertificate(certificate, rawInput, rawOutput)`.

Portanto, enviar apenas `vuc_id` não satisfaz o contrato HTTP atual. O erro observado é explicado diretamente pelo contrato de entrada, antes de qualquer verificação criptográfica.

A rota não consulta `vuc_id` no SQLite nem recupera o certificado pelo identificador.

Em `src/server/vucFormalProof.ts`, `createFormalVucCertificate` gera um par Ed25519 novo em cada chamada e devolve `assinatura_ed25519` e `public_key_pem`. `verifyFormalVucCertificate` verifica a assinatura sobre `hash_input:hash_output:hash_processo`; quando os payloads originais são fornecidos, também recalcula os hashes de entrada e saída.

Em `src/server/sqliteStore.ts:1541-1578`, `recordVucProof` grava um payload JSON no ledger e `listVucLedger` lista os últimos 40 registros. Essa API de ledger, por si só, não prova que o endpoint `formal-verify` faça recuperação por `vuc_id`.

## 3. Diagnóstico inicial

**Causa imediata comprovada:** incompatibilidade entre o corpo enviado pelo operador (`vuc_id` isolado) e o contrato implementado (`certificate` completo).

**Questão ainda aberta:** se o certificado específico emitido pelo Harness foi persistido integralmente e pode ser recuperado depois. A rota `formal-verify` examinada não implementa essa recuperação.

**Não comprovado:** validade criptográfica do certificado específico. A resposta `formalVuc.status = PASS` não substitui a execução de `crypto.verify` sobre o certificado completo.

## 4. Não fazer

- Não regenerar nem substituir o certificado histórico.
- Não apagar nem reescrever registros do ledger.
- Não marcar a ocorrência como resolvida apenas por enviar o objeto completo.
- Não afirmar que a assinatura original é válida sem recuperar e verificar o certificado original.
- Não alterar `main`, fazer merge ou push automático.

## 5. Próxima implementação proposta

Avaliar e implementar, em PR isolado, um contrato explícito de recuperação por identificador:

- `POST /api/vuc/formal-verify` aceita `{ "vuc_id": "..." }` como modo de lookup **somente se** existir persistência durável do certificado completo;
- a busca deve retornar exatamente um certificado pelo `vuc_id`, sem gerar novo certificado como fallback;
- se não houver registro ou estiver incompleto, responder `404`/erro tipado sem mascarar como falha criptográfica;
- verificar assinatura Ed25519 e, quando payloads originais estiverem disponíveis, recalcular os hashes;
- preservar compatibilidade com o contrato atual `{ certificate, rawInput?, rawOutput? }`, ou versioná-lo explicitamente.

A implementação deve primeiro confirmar se o Harness persiste o certificado completo. Não presumir que o ledger contém o objeto esperado.

## 6. Critérios de aceite

- [ ] O certificado original é recuperado pelo `vuc_id` sem regeneração.
- [ ] O conteúdo recuperado corresponde ao certificado originalmente emitido.
- [ ] A assinatura Ed25519 é verificada com a chave pública do próprio certificado.
- [ ] Hashes de entrada/saída são recalculados quando os payloads originais estão disponíveis.
- [ ] Certificado ausente/incompleto é rejeitado com erro tipado.
- [ ] Certificado adulterado é rejeitado.
- [ ] Certificado válido é aceito.
- [ ] Testes de regressão cobrem contrato legado e lookup por ID.
- [ ] `npm run lint`, `npm test` e `npm run build` passam.
- [ ] Nenhuma evidência histórica foi sobrescrita.

## 7. Fontes de código examinadas

- `server.ts`, rota `/api/vuc/formal-verify`, linhas 7371–7379.
- `src/server/vucFormalProof.ts`, emissão e verificação Ed25519.
- `src/server/sqliteStore.ts`, `recordVucProof` e `listVucLedger`, linhas 1541–1578.
- `server.ts`, rota `/api/vuc/formal-proof`, linhas 7357–7369: persiste o certificado completo no ledger sob payload.

**Status final deste registro:** diagnóstico parcial confirmado; validade do certificado histórico e correção ainda não executadas.
